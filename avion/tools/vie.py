"""Depuis avion/ : blender -b --factory-startup --python tools/vie.py"""
from pathlib import Path
from math import pi, radians
import bpy
from mathutils import Vector

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=24

def paint(obj,hexcode):
    m=bpy.data.materials.get(hexcode)
    if not m:
        m=bpy.data.materials.new(hexcode)
        m.diffuse_color=[(v/255)**2.2 for v in bytes.fromhex(hexcode)]+[1]
        m.roughness=.24 if hexcode=='233b47' else .59
    obj.data.materials.append(m)
    return obj

def box(pos,dims,color,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    o=bpy.context.object
    o.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if bevel:
        b=o.modifiers.new('bords','BEVEL'); b.width=bevel; b.segments=2
    return paint(o,color)

def export(name,animated=False):
    if not animated:
        for obj in bpy.context.scene.objects:
            bpy.context.view_layer.objects.active=obj
            for mod in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'kin'/(name+'.glb')),export_format='GLB',export_animations=animated,export_yup=True)

# Axe avant -Y dans Blender, +Z dans le modèle glTF.
def vehicle(name,color,van=False):
    reset()
    l,w,h,r=(2.54,.95,2.24,.36) if van else (2.18,.88,1.5,.315)
    dark,glass='20242a','233b47'
    box((0,0,.62),(2*w,2*l,.72),color,.15)
    box((0,0,.31),(1.6,2*l-.14,.17),dark,.07)
    # Habitacle trapézoïdal, pare-brise incliné et montants.
    a,b=(-2.33,2.39) if van else (-1.36,1.62)
    f,t=(a+.36,b-.06) if van else (a+.71,b-.54)
    def cab(u,v,i,j,base,top,bot,up,c):
        verts=[(x,y,z) for z,lo,hi,q in [(base,u,v,bot),(top,i,j,up)] for y in [lo,hi] for x in [-q,q]]
        mesh=bpy.data.meshes.new('habitacle')
        mesh.from_pydata(verts,[],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(2,6,7,3),(0,4,6,2)])
        obj=bpy.data.objects.new('habitacle',mesh)
        bpy.context.collection.objects.link(obj)
        paint(obj,c)
    z=1.27 if van else .93
    if van:box((0,.03,1.04),(w*2-.08,l*2-.18,.58),color,.06)
    cab(a,b,f,t,z,h-.06,w-.045,w-.19,glass)
    box((0,(f+t)/2,h-.05),(2*w-.28,t-f+.11,.13),color,.055)
    for side in (-1,1):
        for y in ([-1.02,-.16,.68,1.54,2.29] if van else [.18,1.10]):
            post=box((side*(w-.11),y,(z+h)/2),(.065,.092,h-z),color if van else dark)
            post.rotation_euler.y=-side*.145/(h-z)
        box((side*w,-1.21 if van else -.93,z+.08),(.24,.17,.13),dark,.04)
        box((side*(w-.005),0,.46),(.02,2*l-.43,.045),dark)
        for y in [-l+.77,l-.77]:
            for dx,rad,depth,c in [(0,r,.225,'171717'),(.12,r*.61,.025,'a9b0b2'),(.141,r*.31,.023,'53585b')]:
                bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=rad,depth=depth,location=(side*(w-.10+dx),y,r),rotation=(0,pi/2,0))
                paint(bpy.context.object,c)
        for d,c in [(-1,'fff4cd'),(1,'ac2124')]:
            box((side*(w-.27),d*l,.75),(.39,.051,.157),c,.025)
        box((side*w*.98,.62,.85),(.044,.17,.04),'d4d7da')
        if van:box((side*(w-.035),0,1.09),(.03,4.87,.13),'f2be34')
    box((0,-l,.59),(.89,.035,.28),dark,.014)
    for d in (-1,1): box((0,d*(l+.024),.52),(.47,.032,.13),'f4dfae')
    export(name)
for name,c in [('taxi','edb516'),('berline','cfd8da'),('bleue','294868')]:vehicle(name,c)
vehicle('minibus','2389ba',True)

def walker(name,shirt,pants,skin,skirt):
    reset()
    sc=bpy.context.scene
    sc.frame_start=1;sc.frame_end=25
    def ball(x,y,z,a,b,c,col,parent=None):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,location=(x,y,z))
        o=paint(bpy.context.object,col)
        o.scale=(a,b,c);o.parent=parent
        return o
    ball(0,0,1.20,.212,.133,.337,shirt)
    ball(0,0,.99,.185,.126,.14,pants)
    ball(0,0,1.48,.065,.069,.10,skin)
    ball(0,-.013,1.62,.105,.114,.137,skin)
    ball(0,.01,1.69,.115,.118,.10,'211713')
    ball(0,-.123,1.61,.023,.027,.028,skin)
    if skirt:
        ball(0,.095,1.72,.095,.086,.093,'231917')
        bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=.239,radius2=.163,depth=.46,location=(0,0,.828))
        paint(bpy.context.object,pants)
    for side in [-1,1]:
        for arm in [False,True]:
            bpy.ops.object.empty_add(location=(side*(.21 if arm else .089),0,1.385 if arm else .961))
            joint=bpy.context.object
            if arm:
                ball(0,0,-.105,.075,.075,.165,shirt,joint)
                ball(0,-.024,-.345,.052,.055,.194,skin,joint)
                ball(0,-.059,-.54,.045,.045,.07,skin,joint)
            else:
                ball(0,0,-.20,.094,.103,.261,pants,joint)
                ball(0,.008,-.642,.066,.079,.26,skin if skirt else pants,joint)
                ball(0,-.051,-.9,.072,.135,.056,'302522',joint)
            for frame,bend in [(1,-1),(7,0),(13,1),(19,0),(25,-1)]:
                joint.rotation_euler.x=radians(side*bend*(-19 if arm else 18))
                joint.keyframe_insert(data_path='rotation_euler',frame=frame)
    export(name,True)
walker('marche-a','eaa33a','27566e','70452d',False)
walker('marche-b','c44940','183a4a','503325',True)
walker('marche-c','f7e7c9','5c554b','885238',False)
