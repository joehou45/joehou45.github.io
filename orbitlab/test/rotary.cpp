#include <cassert>
#include <string>
#include <cmath>
#include <cstdio>
using String=std::string;
static unsigned long clockMs;
unsigned long millis(){return clockMs;}
float constrain(float v,float lo,float hi){return v<lo?lo:v>hi?hi:v;}
struct SerialMock{
 void begin(int){}
 bool available(){return false;}
 char read(){return 0;}
 void println(const char*){}
 void println(unsigned long){}
 void print(const char*){}
} Serial;
struct Servo{
 bool on=false;
 void attach(int){on=true;}
 void detach(){on=false;}
 bool attached(){return on;}
 void write(int){}
};
#define AZ_PIN 0
#define EL_PIN 1
#define ORBITLAB_TEST
#include "rotator.ino"
void point(const char* msg){line=msg;command();}
int main(){
 setup();
 point("OL19 POINT 1 100 20 10");assert(!active);
 point("OL19 HELLO");point("OL19 POINT 1 100 20 10");assert(active);
 clockMs=20;loop();assert(a<=90.201&&b<=.201);
 clockMs=WATCHDOG_MS-1;loop();assert(active);
 clockMs++;loop();assert(!active&&!az.attached()&&!el.attached());
 for(auto bad:{"OL19 POINT 2 181 5 5","OL19 POINT 2 0 -1 5","OL19 POINT 2 0 5 91","OL19 POINT 2 5 5 5x","OL19 POINT 2 nan 5 5"}){
  point("OL19 HELLO");point("OL19 POINT 1 30 10 10");assert(active);
  point(bad);assert(!active&&!ready);
 }
 point("OL19 HELLO");point("OL19 POINT 1 30 10 10");point("OL19 POINT 1 30 10 10");assert(!active);
 point("OL19 HELLO");point("OL19 POINT 1 30 10 10");point("OL19 STOP");assert(!active);
}
