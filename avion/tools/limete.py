"""Depuis avion/, blender -b --factory-startup --python tools/limete.py"""
from math import sin, cos, tau, radians
from pathlib import Path
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
for name, rgb in dict(beton='cebda5', travertin='eadac3', vitrage='30546a',
                      ombre='685846', cuivre='b5804e', acier='a4a8aa', feu='cb3729').items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [pow(c/255,2.2) for c in bytes.fromhex(rgb)] + [1]
    mat.roughness = .18 if name == 'vitrage' else .72
    materials[name] = mat

def ring(z, top, r, upper, color, x=0, y=0, sides=32):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=upper,
        depth=top-z, location=(x,y,(z+top)/2))
    bpy.context.object.data.materials.append(materials[color])

def ribs(radius, z, end, size, number, color):
    for i in range(number):
        a = tau*i/number
        ring(z,end,size,size,color,radius*cos(a),radius*sin(a),6)

# Socle en gradins, quatre fûts et belvédère, proportions interprétées.
for i in range(5):
    ring(i*.6-1,(i+1)*.6,26-i*1.6,26-i*1.6,'travertin')
ring(3,10,17,17,'vitrage')
ribs(17,3,10,.65,32,'beton')
ring(10,11,19,19,'travertin')
ring(11,15,18,12,'beton')
ring(12,156,6,6,'ombre')
for x in [-5,5]:
    for y in [-5,5]:
        ring(12,155,4.7,4.1,'beton',x,y)
        for k in range(8):
            a = k*tau/8
            ring(14,151,.32,.25,'travertin',x+4.35*cos(a),y+4.35*sin(a),6)
ring(148,155,10,17,'beton')
for z,r in [(155,17),(160,18),(165,15)]:
    ring(z,z+1,r+.8,r+.8,'travertin')
    ring(z+1,z+4.5,r-.6,r-.6,'vitrage')
    ribs(r-.45,z+1,z+4.5,.20,40,'cuivre')
    ring(z+4.5,z+5,r,r,'beton')
ring(170,174,15,7,'travertin')
ring(174,184,6,2,'beton')
for i in range(6):
    ring(184+4*i,188+4*i,1.3-i*.19,1.11-i*.19,'acier' if i%2 else 'feu')
ring(208,210,.26,.1,'feu')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'kin/limete.glb'),export_format='GLB',export_yup=True)
