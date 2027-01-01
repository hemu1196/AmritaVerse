/** Original approximate residence facade layout, deliberately independent of reference assets. */
export type ResidenceStyle = 'veranda' | 'vertical' | 'court';
export interface ResidencePalette {
  style: ResidenceStyle;
  wall: string; trim: string; glass: string; reveal: string;
  bayWidth: number; windowFraction: number;
}
const STYLES: readonly ResidencePalette[] = [
  {style:'veranda',wall:'#e8b69c',trim:'#fff2df',glass:'#294858',reveal:'#ad826c',bayWidth:4.8,windowFraction:.46},
  {style:'vertical',wall:'#e9cfaa',trim:'#fbf0db',glass:'#35566c',reveal:'#b99b77',bayWidth:3.8,windowFraction:.55},
  {style:'court',wall:'#efd8b4',trim:'#fcf7e8',glass:'#384e59',reveal:'#b49a7b',bayWidth:4.5,windowFraction:.50},
];
export function residencePalette(id: string, courtyard: boolean, height: number): ResidencePalette {
  if(courtyard) return STYLES[2];
  if(height>15) return STYLES[1];
  const hash=[...id].reduce((v,c)=>(v*31+c.charCodeAt(0))>>>0,0);
  return STYLES[hash%2];
}
export interface WindowBay { left:number; right:number; bottom:number; top:number; cellLeft:number; cellRight:number; floorBottom:number; floorTop:number }
/** Window openings subdivide each edge into disjoint bays and stories. */
export function residenceBays(length:number,height:number,style:ResidencePalette):WindowBay[] {
  if(length<3 || height<2.6) return [];
  const columns=Math.max(1,Math.floor(length/style.bayWidth));
  const floors=Math.max(1,Math.round(height/3.3));
  const step=length/columns, floor=height/floors;
  const out:WindowBay[]=[];
  for(let i=0;i<columns;i++) for(let j=0;j<floors;j++){
    const cellLeft=i*step, cellRight=(i+1)*step, floorBottom=j*floor, floorTop=(j+1)*floor;
    const half=Math.min(step*style.windowFraction/2,1.35);
    out.push({cellLeft,cellRight,floorBottom,floorTop,
      left:cellLeft+step/2-half,right:cellLeft+step/2+half,
      bottom:floorBottom+floor*.26,top:floorBottom+floor*.79});
  }
  return out;
}
