// Same polynomial smooth minimum as the 2D distance-field slice.
// Its gradient has norm <= 1, giving a conservative step outside the blend.
export const marchFragment = `
varying vec2 vUv;
uniform vec3 uEye,uForward,uRight,uUp;
uniform float uAspect,uSeparation,uBlend,uField;

vec2 field(vec3 p) {
  vec3 delta=vec3(uSeparation*.5,0.,0.);
  float a=length(p+delta)-.85,b=length(p-delta)-.85;
  float h=clamp(.5+.5*(b-a)/max(uBlend,.00001),0.,1.);
  return vec2(mix(b,a,h)-uBlend*h*(1.-h),h);
}
vec3 normal(vec3 p){
  vec2 h=vec2(.001,0.);
  vec3 n=vec3(field(p+h.xyy).x-field(p-h.xyy).x,
              field(p+h.yxy).x-field(p-h.yxy).x,
              field(p+h.yyx).x-field(p-h.yyx).x);
  return n/max(length(n),.000001);
}
void main(){
  vec2 q=(vUv*2.-1.)*vec2(uAspect,1.);
  vec3 ray=normalize(uForward+.445*(q.x*uRight+q.y*uUp));
  vec3 p=uEye;
  float t=0.,steps=0.;
  vec2 v=vec2(0.);
  bool hit=false;
  for(int i=0;i<80;i++){
    p=uEye+t*ray;
    v=field(p);
    steps+=1.;
    if(v.x<.0005){hit=true;break;}
    t+=v.x;
    if(t>length(uEye)+3.)break;
  }
  vec3 color=vec3(.04,.06,.09);
  if(hit){
    vec3 n=normal(p);
    vec3 l=normalize(vec3(-.6,1.,.7));
    vec3 base=mix(vec3(.29,.88,.69),vec3(.62,.54,1.),v.y);
    float nl=max(0.,dot(n,l));
    float rim=pow(1.-clamp(dot(n,-ray),0.,1.),3.);
    color=base*(.21+.79*nl)+.20*rim;
    if(nl>0.)color+=.6*pow(max(0.,dot(reflect(ray,n),l)),48.);
    if(uField>.5)color=n*.5+.5;
  }
  if(uField>1.5){
    color=mix(vec3(.08,.24,.54),vec3(1.,.52,.14),sqrt(steps/80.));
    if(!hit)color*=.4;
  }
  gl_FragColor=vec4(color,1.);
}`;
