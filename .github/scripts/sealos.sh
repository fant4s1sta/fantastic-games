#!/usr/bin/env bash
set -euo pipefail

umask 077
credentials=$(mktemp -d)
trap 'rm -rf "$credentials"' EXIT
export DOCKER_CONFIG="$credentials" KUBECONFIG="$credentials/kubeconfig"
printf '%s' "${KUBECONFIG_B64:?}" | base64 --decode > "$KUBECONFIG"
unset KUBECONFIG_B64
printf '%s' "${REGISTRY_PASSWORD:?}" | docker login "${IMAGE%%/*}" -u "${REGISTRY_USER:?}" --password-stdin
unset REGISTRY_PASSWORD

get_deployment() {
  kubectl get deployment "${DEPLOYMENT:?}" --request-timeout=20s -o json
}

# The Sealos container and Deployment share a name. Refuse a different repository
# or a scaled-out workload because active rooms belong to one server process.
target="${IMAGE:?}:$GITHUB_SHA-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
patch=$(get_deployment | jq -ce --arg name "$DEPLOYMENT" --arg repo "$IMAGE:" --arg target "$target" '
  .spec.template.spec.containers as $containers |
  ($containers | map(.name) | index($name)) as $i |
  select($i != null and .spec.replicas == 1 and ($containers[$i].image | startswith($repo))) |
  [
    {op:"test", path:"/metadata/uid", value:.metadata.uid},
    {op:"test", path:"/metadata/resourceVersion", value:.metadata.resourceVersion},
    {op:"replace", path:"/spec/template/spec/containers/\($i)/image", value:$target},
    {op:"add", path:"/metadata/annotations/originImageName", value:$target}
  ]')
update=(kubectl patch deployment "$DEPLOYMENT" --type=json --patch "$patch" --request-timeout=30s)
"${update[@]}" --dry-run=server -o name

if [[ "$GITHUB_EVENT_NAME" == push ]]; then
  docker tag fantastic-games:ci "$target"
  docker push "$target"
  "${update[@]}" -o name

  # Poll by name so the publisher needs no list/watch access to other workloads.
  for attempt in {1..60}; do
    if get_deployment | jq -e --arg target "$target" '
      (.spec.template.spec.containers | any(.image == $target)) and
      .status.observedGeneration == .metadata.generation and
      .status.updatedReplicas == 1 and .status.replicas == 1 and .status.availableReplicas == 1
    ' > /dev/null; then
      break
    fi
    if (( attempt == 60 )); then echo "Rollout timed out" >&2; exit 1; fi
    sleep 5
  done
fi

curl -fsS --max-time 20 --retry 3 "${PUBLIC_URL:?}/" -o /dev/null
