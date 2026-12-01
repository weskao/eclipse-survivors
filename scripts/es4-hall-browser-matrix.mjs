const sizes=[['portrait-320',320,640,true],['portrait-390',390,844,true],['landscape-640',640,320,true],['landscape-844',844,390,true],['foldable-540',540,720,true],['tablet-768',768,1024,true],['desktop-1440',1440,900,false]]
export function hallBrowserCases(shard='all') {
  const all=['chromium','webkit'].flatMap(engine=>sizes.map(size=>[engine,...size]))
  switch (shard) {
    case 'all': return all
    case 'chromium': return all.filter(([engine])=>engine==='chromium')
    case 'webkit-portrait': return all.filter(([engine,device])=>engine==='webkit'&&device.startsWith('portrait-'))
    case 'webkit-landscape': return all.filter(([engine,device])=>engine==='webkit'&&device.startsWith('landscape-'))
    case 'webkit-large': return all.filter(([engine,device])=>engine==='webkit'&&!device.startsWith('portrait-')&&!device.startsWith('landscape-'))
    default: throw new RangeError('Unknown Hall browser shard: '+shard)
  }
}
