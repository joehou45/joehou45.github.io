"""Build both rigged birds + the action library. build_birds(dens) -> (data dict, armature data, helper actions, action library)"""
import time, pickle, os
import geo
from geo import GREY, WHITE, bird
from actions import *
MATS=dict(barb=M_BARB,skin=M_SKIN,vane=M_VANE,beak=M_BEAK,leg=M_LEG,ring=M_RING,eye=M_EYE)
def build_birds(dens=.6):
    outs={}
    for key,c in(('grey',GREY),('white',WHITE)): o=bird(c,dens,np.random.default_rng(7)); o['name']=c['name']; o['dens']=dens; outs[key]=o
    G=outs['grey']; ad,acts,rest=make_armature(G['bones'],G['spreadM'],G['fanM']); D={}
    for k,o in outs.items(): o['spreadM']=G['spreadM']; D[k]=bird_data(o,rest,MATS)
    lib=library(rest); return D,ad,acts,lib,rest
