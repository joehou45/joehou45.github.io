// OL19 receive antenna demo. Calibrate both axes to 90/0 before enabling.
// Use an external motor cutoff. STOP detaches PWM, it is not a brake.
#ifndef WATCHDOG_MS
#define WATCHDOG_MS 1000UL
#endif
static_assert(WATCHDOG_MS >= 300 && WATCHDOG_MS <= 1000, "watchdog range 300-1000 ms");
#ifndef ORBITLAB_TEST
#ifdef ESP32
#include <ESP32Servo.h>
#define AZ_PIN 18
#define EL_PIN 19
#else
#include <Servo.h>
#define AZ_PIN PA0
#define EL_PIN PA1
#endif
#endif
unsigned long lastSeq=0;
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
 if(line=="OL19 HELLO"&&!active){ready=true;lastSeq=0;Serial.println("OL19 READY");return;}
 unsigned long seq;
 float u,v,w;char tail;
 if(!ready||sscanf(line.c_str(),"OL19 POINT %lu %f %f %f%c",&seq,&u,&v,&w,&tail)!=4||seq!=lastSeq+1||
    !(u>=0&&u<=180&&v>=0&&v<=90&&w>0&&w<=90)){
  halt();Serial.println("ERR limit");return;
 }
 lastSeq=seq;x=u;y=v;speedLimit=w;rx=millis();
 if(!active){
  az.attach(AZ_PIN);el.attach(EL_PIN);
  if(!az.attached()||!el.attached()){az.detach();el.detach();halt();Serial.println("ERR PWM");return;}
  az.write(round(a));el.write(round(b));stepAt=rx;active=true;
 }
 Serial.print("ACK ");Serial.println(seq);
}
void setup(){Serial.begin(115200);}
void loop(){
 if(active&&millis()-rx>=WATCHDOG_MS)halt();
 if(Serial.available()){
  char c=Serial.read();
  if(c=='\n'){command();line="";}
  else if(c>=32&&c<=126&&line.length()<90)line+=c;
  else{halt();line="";}
 }
 unsigned long now=millis();
 if(active&&now-stepAt>=20){
  float d=speedLimit*0.02f;stepAt=now;
  a+=constrain(x-a,-d,d);b+=constrain(y-b,-d,d);
  az.write(round(a));el.write(round(b));
 }
}
