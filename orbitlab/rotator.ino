// OL19 receive antenna demo. Calibrate both axes to 90/0 before enabling.
// Use an external motor cutoff. STOP detaches PWM, it is not a brake.
#ifdef ESP32
#include <ESP32Servo.h>
#define AZ_PIN 18
#define EL_PIN 19
#else
#include <Servo.h>
#define AZ_PIN PA0
#define EL_PIN PA1
#endif
Servo az,el;
float a=90,b=0,x=90,y=0,speedLimit=10;
unsigned long rx,stepAt;
bool active=false,ready=false;
String line;
void halt(){
 if(active){az.detach();el.detach();}
 active=ready=false;
}
void command(){
 if(line=="OL19 STOP"){halt();return;}
 if(line=="OL19 HELLO"&&!active){ready=true;Serial.println("OL19 READY");return;}
 unsigned long seq;
 float u,v,w;
 if(!ready||sscanf(line.c_str(),"OL19 POINT %lu %f %f %f",&seq,&u,&v,&w)!=4||
    !(u>=0&&u<=180&&v>=0&&v<=90&&w>0&&w<=90)){
  halt();Serial.println("ERR limit");return;
 }
 x=u;y=v;speedLimit=w;rx=millis();
 if(!active){
  az.attach(AZ_PIN);el.attach(EL_PIN);
  if(!az.attached()||!el.attached()){az.detach();el.detach();halt();Serial.println("ERR PWM");return;}
  az.write(round(a));el.write(round(b));stepAt=rx;active=true;
 }
 Serial.print("ACK ");Serial.println(seq);
}
void setup(){Serial.begin(115200);}
void loop(){
 if(active&&millis()-rx>=1000)halt();
 if(Serial.available()){
  char c=Serial.read();
  if(c=='\n'){command();line="";}
  else if(line.length()<90)line+=c;
  else{halt();line="";}
 }
 unsigned long now=millis();
 if(active&&now-stepAt>=20){
  float d=speedLimit*0.02f;stepAt=now;
  a+=constrain(x-a,-d,d);b+=constrain(y-b,-d,d);
  az.write(round(a));el.write(round(b));
 }
}
