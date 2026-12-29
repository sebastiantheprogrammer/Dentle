import { ImageResponse } from "next/og";
export const config = {runtime:"edge"};
export default function social(){
  return new ImageResponse(<div style={{display:"flex",flexDirection:"column",justifyContent:"center",width:"100%",height:"100%",background:"#102f2a",color:"#f7fff6",padding:"80px"}}>
    <div style={{display:"flex",alignItems:"center",fontSize:58,color:"#a2edaa"}}><svg width="72" height="72" viewBox="0 0 32 32"><path d="M10.4 3.8c2.1 0 3.5 1.1 5.6 1.1s3.5-1.1 5.6-1.1c3.9 0 6.5 3.2 6 7.6-.3 2.6-1.4 4.6-2.5 6.5-1 1.8-1.4 3.7-1.8 5.8-.5 2.6-1.3 5.5-3.3 5.5-1.5 0-1.9-2.2-2.4-4.6-.4-1.9-.7-3.4-1.6-3.4s-1.2 1.5-1.6 3.4c-.5 2.4-.9 4.6-2.4 4.6-2 0-2.8-2.9-3.3-5.5-.4-2.1-.8-4-1.8-5.8-1.1-1.9-2.2-3.9-2.5-6.5-.5-4.4 2.1-7.6 6-7.6Z" fill="#a2edaa"/></svg> Dentle</div>
    <div style={{display:"flex",fontSize:76,letterSpacing:"-4px",marginTop:44}}>Daily dental diagnosis game</div>
    <div style={{display:"flex",fontSize:43,marginTop:14}}>One case. Six tries. Can you solve it?</div>
    <div style={{display:"flex",marginTop:55}}>{[0,1,2,3,4,5].map(i=><div key={i} style={{width:112,height:23,borderRadius:5,marginRight:12,background:i===2?"#9fea9b":i<2?"#fa997b":"#375650"}}/>)}</div>
  </div>,{width:1200,height:630,headers:{"Cache-Control":"public, max-age=86400, s-maxage=604800"}});
}
