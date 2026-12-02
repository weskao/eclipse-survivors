export function placement(part,scale){
 const [x,y]=part.origin,[w,h]=part.size,[px,py]=part.pivotLocal
 if(![x,y,w,h,px,py,scale,...part.pivotWorld].every(Number.isFinite)||w<=0||h<=0||scale<=0||x+px!==part.pivotWorld[0]||y+py!==part.pivotWorld[1])throw new Error('Invalid part pivot or geometry')
 return {x:(x+px)*scale,y:(y+py)*scale,ax:px/w,ay:py/h}
}
