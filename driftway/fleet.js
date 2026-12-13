// Dimensions are half-width, half-length and total height, in metres.
export const specs={
 gt:   {label:'GT',     w:.994,l:2.23,h:1.45,mass:1.4,acc:8.8,max:56,brake:16.8,tyre:.356,track:.908,axles:[-1.345,1.35],eye:1.185,seat:-.16},
 jeep: {label:'吉普車', w:1.01,l:2.38,h:2.04,mass:2,acc:6.7,max:47,brake:14,tyre:.43,track:.89,axles:[-1.48,1.53],eye:1.73,seat:.02},
 tesla:{label:'Tesla',  w:.96,l:2.36,h:1.48,mass:1.83,acc:10.6,max:58,brake:17.4,tyre:.356,track:.85,axles:[-1.43,1.45],eye:1.19,seat:-.11},
 truck:{label:'大卡車', w:1.26,l:5.16,h:3.89,mass:9,acc:4.8,max:36,brake:11,tyre:.52,track:1.04,axles:[-3.8,-2.43,3.64],eye:2.82,seat:3.53}
};
export const RIGHT=2.16;
export const RAIL_CARS=5,COACH=17.4,TRAIN_LENGTH=RAIL_CARS*COACH;
export const ROLL_TIME=1.4;
export const FLIGHT=3,RECHARGE=6,PEAK=6.6;
