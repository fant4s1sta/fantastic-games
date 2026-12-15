// The deck stores these indices, so a saved match keeps the same pairs.
export const faces = [
  ['wand', '星星魔杖'],
  ['heart', '飞翼爱心'],
  ['gem', '蓝宝石'],
  ['clover', '四叶草'],
  ['potion', '魔法药水'],
  ['rainbow', '云朵彩虹'],
  ['cherries', '双生樱桃'],
  ['bell', '幸运铃铛'],
].map(([key, name]) => ({ name, src: '/games/pairs/assets/' + key + '.svg' }))
