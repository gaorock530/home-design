const {rectPoints,outline,rotated,orientedBox,twist,orientHost,cross2,inBox,planarOverlap,traceBox,spanAt}=Footprints
const $=id=>document.getElementById(id),c=$('cv'),ctx=c.getContext('2d'),base=M.P.slice()
const viewLoad=UI.loading($('viewLoad'))
