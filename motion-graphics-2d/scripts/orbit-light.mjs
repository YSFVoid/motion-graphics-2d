// Canvas 2D. All measurements are in unscaled scene units.
const TAU=2*Math.PI
const noise=i=>{const v=Math.sin(163.78*i+23)*24377.3;return v-Math.floor(v)}
function saved(g,draw){
  g.save()
  try{draw()}finally{g.restore()}
}

export function glow(g,x,y,r,color,strength=1) {
  if(![x,y,r,strength].every(Number.isFinite)||r<0)throw new RangeError('Invalid glow')
  if(r===0 || strength<=0)return
  saved(g,()=>{
    g.globalAlpha*=Math.min(1,strength)
    const grad=g.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,color)
    grad.addColorStop(1,/^#[0-9a-f]{6}$/i.test(color) ? color+'00' : 'transparent')
    g.fillStyle=grad
    g.fillRect(x-r,y-r,2*r,2*r)
  })
}

export function glint(g,x,y,r,color,angle=0) {
  if(r<=0)return
  glow(g,x,y,r*1.65,color,.65)
  saved(g,()=>{
    g.translate(x,y);g.rotate(angle);g.scale(r,r)
    g.fillStyle='#ffffff';g.beginPath();g.moveTo(0,-1)
    for(let i=0;i<4;i++){
      g.quadraticCurveTo(.055,-.055,i%2?1:1.55,0)
      g.rotate(Math.PI/2)
    }
    g.fill()
  })
}

// Locate the shared boundary before dividing each strip. Both sides own the same edge.
function splitDepth(points) {
  const runs=[]
  let run
  for(const b of points){
    if(!run || run.behind!==(b.z<0)){
      const next={behind:b.z<0,points:[]}
      if(run){
        const a=run.points.at(-1),k=a.z/(a.z-b.z),cross={}
        for(const field of Object.keys(a))cross[field]=a[field]+k*(b[field]-a[field])
        run.points.push(cross)
        next.points.push(cross)
      }
      runs.push(next)
      run=next
    }
    run.points.push(b)
  }
  return runs
}

function stroke(g,points,half,color,alpha,offset=0) {
  if(!alpha||points.length<2)return
  saved(g,()=>{
    g.globalAlpha*=alpha
    g.fillStyle=color
    g.beginPath()
    function edge(q,side){
      const d=(side*half+offset)*q.w
      g.lineTo(q.x+q.nx*d,q.y+q.ny*d)
    }
    for(const q of points)edge(q,1)
    for(let i=points.length-1;i>=0;i--)edge(points[i],-1)
    g.closePath();g.fill()
  })
}

export function drawOrbit(g,track,time,{
  drawBody,drawMark,color='#007bff',edge='#4ceaff',core='#efffff',
  nozzle=58,width=26,lag=track.duration*.21,particles=40,wake=true
}={}){
  if(typeof drawBody!=='function'||typeof drawMark!=='function')throw new TypeError('Supply drawBody and drawMark')
  if(![nozzle,width,lag].every(Number.isFinite)||nozzle<0||width<=0||lag<=0||lag>track.duration||
      !Number.isInteger(particles)||particles<0||particles>1000)throw new RangeError('Invalid trail settings')
  const p=track.pose(time)
  const points=[]
  function sample(age){
    const q=track.pose(time-age),u=age/lag
    const nx=-Math.sin(q.angle),ny=Math.cos(q.angle)
    const d=nozzle*q.scale*Math.max(0,1-u*3)**2
    return {x:q.x-ny*d,y:q.y+nx*d,nx,ny,z:q.z,power:p.history!==null && age>p.history ? 0 : q.power,scale:q.scale}
  }
  for(let i=0;i<=96;i++){
    const u=i/96,q=sample(lag*u)
    points.push({...q,w:width*q.scale*(1-u)**.95*p.power*q.power})
  }
  const trail=splitDepth(points)
  const residual=[]
  if(wake){
    for(let i=0;i<=96;i++){
      const u=i/96,q=sample(lag*(.45+1.55*u))
      residual.push({...q,w:width*q.scale*.05*Math.sin(Math.PI*u)*p.power*q.power})
    }
  }
  const after=splitDepth(residual)
  function pass(behind){
    for(const run of after){
      if(run.behind!==behind)continue
      stroke(g,run.points,3.2,color,.18)
      stroke(g,run.points,1,edge,.72)
    }
    for(const run of trail){
      if(run.behind!==behind)continue
      stroke(g,run.points,1.9,color,.09)
      stroke(g,run.points,1.12,color,.25)
      stroke(g,run.points,.52,color,.95)
      stroke(g,run.points,.31,edge,1)
      stroke(g,run.points,.13,core,1)
      stroke(g,run.points,.046,edge,.78,.9)
      stroke(g,run.points,.035,edge,.62,-.79)
    }
    for(let i=0;i<particles;i++){
      const u=(i*.61803399+p.phase*6)%1
      const q=points[Math.floor(u*96)]
      if((q.z<0)!==behind || q.w<=0)continue
      const drift=(noise(i)-.5)*width*(1+7*u)
      saved(g,()=>{
        g.globalAlpha*=Math.min(1,q.w/width)*Math.sin(Math.PI*u)
        g.fillStyle=i%3?edge:core
        g.beginPath()
        g.ellipse(q.x+q.nx*drift,q.y+q.ny*drift,width*(.06+noise(i+101)*.24),
          width*.045,Math.atan2(-q.nx,q.ny),0,TAU)
        g.fill()
      })
    }
    if((p.z<0)===behind)saved(g,()=>{
      g.translate(p.x,p.y);g.rotate(p.angle);g.scale(p.scale,p.scale)
      const flicker=.86+.08*Math.sin(TAU*24*p.phase)+.06*Math.sin(TAU*39*p.phase)
      glow(g,-nozzle,0,width*3.5,color,p.power*flicker)
      glow(g,-nozzle,0,width*.9,core,p.power)
      drawBody(g,p)
    })
  }
  // Keep clip and transform mutations inside each user's own draw call.
  pass(true)
  saved(g,()=>drawMark(g,p))
  pass(false)
  return p
}

// Optional local +X silhouette for a motion proof. Replace with the project's separated art.
export function rocket(g,p,accent='#049dff',edge='#95f6ff',ink='#021537'){
  saved(g,()=>{
    g.scale(1,1-.18*Math.abs(p.bank))
    g.lineJoin='round';g.lineWidth=5;g.strokeStyle=ink
    for(const side of [-1,1])saved(g,()=>{
      g.scale(1,side*(1+side*.36*p.bank))
      g.beginPath();g.moveTo(-6,15);g.quadraticCurveTo(-44,49,-96,43)
      g.quadraticCurveTo(-66,31,-50,11);g.closePath()
      g.fillStyle=accent;g.fill();g.stroke()
    })
    g.beginPath();g.moveTo(-60,-17);g.quadraticCurveTo(12,-34,72,0)
    g.quadraticCurveTo(12,34,-60,17);g.closePath()
    const hull=g.createLinearGradient(0,-21,0,21)
    for(const [u,c] of [[0,edge],[.24,'white'],[.3,edge],[.44,accent],[.75,accent],[1,ink]])hull.addColorStop(u,c)
    g.fillStyle=hull;g.fill();g.stroke()
  })
}
