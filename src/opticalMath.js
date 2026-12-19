import {refract2} from './math.js';

// Non-polarized dielectric interface, followed by absorption along a specified
// path. The returned transmitted fraction is a power ratio, not radiance.
export function dielectric(angle,n1,n2,absorption,distance){
  const theta=refract2(angle,n1,n2);
  if(theta===null)return {theta,F:1,T:null,transmitted:0};
  const ci=Math.cos(angle),ct=Math.cos(theta);
  const rs=(n1*ci-n2*ct)/(n1*ci+n2*ct);
  const rp=(n2*ci-n1*ct)/(n2*ci+n1*ct);
  const F=(rs*rs+rp*rp)/2,T=Math.exp(-absorption*distance);
  return {theta,F,T,transmitted:(1-F)*T};
}

// In the 2D light field slice, the aperture lies at x = -2 and the image at x = 0.
export const lightFieldProjection=(u,[x,y])=>u+(y-u)*2/(x+2);
