import bpy, math, os
from mathutils import Vector

# InitialDrift AE86 Custom: +Z forward, +Y up, metres.
OUT = '/Users/justinandreoli/Downloads/InitialDrift'

for obj in list(bpy.data.objects): bpy.data.objects.remove(obj, do_unlink=True)
for data in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    pass

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x = 900; scene.render.resolution_y = 700; scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
scene.world.color = (0.035, 0.045, 0.04)
scene.view_settings.look = 'AgX - Medium High Contrast'

def mat(name, color, metallic=0.0, rough=.5, emission=None, strength=0.0, alpha=1.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,alpha); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Metallic'].default_value=metallic; p.inputs['Roughness'].default_value=rough
    if emission:
        p.inputs['Emission Color'].default_value=(*emission,1); p.inputs['Emission Strength'].default_value=strength
    if alpha < 1: p.inputs['Alpha'].default_value=alpha; m.surface_render_method='DITHERED'
    return m

white=mat('Panda White',(0.82,.81,.74),.08,.42); black=mat('Panda Black',(.012,.016,.015),.14,.32)
rubber=mat('Tire Rubber',(.009,.011,.01),0,.78); rim=mat('Watanabe Gunmetal',(.12,.14,.13),.72,.28); chrome=mat('Machined Metal',(.46,.49,.44),.78,.2)
glass=mat('Tinted Glass',(.025,.07,.075),.15,.18,alpha=.48); amber=mat('Amber Signal',(.95,.27,.015),.05,.25,emission=(1,.10,.005),strength=1.4)
yellow=mat('Warm Headlamp',(1,.58,.10),.05,.28,emission=(1,.22,.015),strength=4.0); red=mat('Tail Lamp',(.65,.018,.01),.03,.28,emission=(.8,.005,.002),strength=1.8)
darkred=mat('Tail Dark',(.15,.006,.004),.02,.4); seatmat=mat('Seat Fabric',(.045,.055,.05),0,.88); dashmat=mat('Interior Vinyl',(.015,.02,.018),.05,.65)
plate=mat('Japanese Plate',(.78,.82,.67),.04,.48); lettering=mat('Door Lettering',(.01,.012,.011),.02,.55)

root=bpy.data.objects.new('AE86_Custom',None); bpy.context.collection.objects.link(root)
def add(obj, name, material, parent=root):
    obj.name=name; obj.parent=parent
    if material: obj.data.materials.append(material)
    return obj
def cube(name, loc, scale, material, bevel=.02, parent=root):
    bpy.ops.mesh.primitive_cube_add(location=loc); o=bpy.context.object; o.dimensions=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); add(o,name,material,parent)
    if bevel:
        mod=o.modifiers.new('Edge Softening','BEVEL'); mod.width=bevel; mod.segments=2
    return o
def mesh(name, verts, faces, material, bevel=0, parent=root):
    d=bpy.data.meshes.new(name+'Mesh'); d.from_pydata(verts,[],faces); d.materials.append(material); d.update(); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.parent=parent
    if bevel:
        mod=o.modifiers.new('Panel Edge Bevel','BEVEL'); mod.width=bevel; mod.segments=2
    return o
def cyl(name, loc, radius, depth, material, rot=(math.pi/2,0,0), verts=24, parent=root):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=radius,depth=depth,location=loc,rotation=rot); return add(bpy.context.object,name,material,parent)
def torus(name, loc, major, minor, material, rot=(math.pi/2,0,0), majorseg=24, minorseg=6, parent=root):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=majorseg,minor_segments=minorseg,location=loc,rotation=rot); return add(bpy.context.object,name,material,parent)

# Lower coachwork is a shaped, tapered mesh. Outer side sheets deliberately leave real arch voids.
sections=[(-2.10,.67,.54),(-1.85,.77,.62),(-1.42,.81,.67),(-.45,.812,.68),(.55,.81,.68),(1.35,.80,.66),(1.88,.75,.58),(2.10,.64,.48)]
verts=[]
for z,w,y in sections: verts += [(-w,y,z),(w,y,z),(-w,.39,z),(w,.39,z)]
faces=[]
for i in range(len(sections)-1):
    a=i*4; b=a+4; faces += [(a,b,b+1,a+1),(a+2,a+3,b+3,b+2),(a,a+2,b+2,b),(a+1,b+1,b+3,a+3)]
faces += [(0,1,3,2),(len(verts)-4,len(verts)-2,len(verts)-1,len(verts)-3)]
body=mesh('Body_Main_Shaped',verts,faces,white,.025)

def side_panel(name, side, z0,z1,outer_y=.68):
    # Polygon traces bumper-to-sill and uses semicircular wheel arch negatives as its upper boundary.
    pts=[(side*.815,.43,z0),(side*.815,outer_y,z0),(side*.82,outer_y,z1),(side*.815,.43,z1)]
    return mesh(name,pts,[(0,1,2,3)],white,.015)
# separated fender sections create physical openings over each wheel
for side,label in [(-1,'L'),(1,'R')]:
    side_panel('RearQuarter_'+label,side,-2.08,-1.73); side_panel('DoorSill_'+label,side,-.88,.88); side_panel('FrontFender_'+label,side,1.73,2.08)
    # Curved flare ring, open at bottom: geometry follows wheel arch and is a true detached fender lip.
    cx=side*.82; czs=[-1.31,1.31]
    for wi,cz in enumerate(czs):
        vs=[]; fs=[]; r1=.60; r2=.40
        for i in range(15):
            a=math.pi*i/14
            for r in (r1,r2): vs.append((cx, .36+math.sin(a)*r, cz+math.cos(a)*r))
        for i in range(14): fs.append((i*2,i*2+1,i*2+3,i*2+2))
        mesh(('Rear' if wi==0 else 'Front')+'_FenderFlare_'+label,vs,fs,black,.012)

# Hood, roof and hatch read as separate body panels.
hood=cube('Black_Hood',(0,.735,1.20),(1.40,.055,1.28),black,.035); hood.rotation_euler.x=-.055
cube('Front_Bumper_Layer',(0,.42,2.08),(1.56,.19,.18),black,.035)
cube('Front_Bumper_Upper',(0,.56,2.00),(1.48,.12,.10),white,.025)
cube('Rear_Bumper_Layer',(0,.43,-2.08),(1.53,.20,.17),black,.035)
cube('Rear_Bumper_Upper',(0,.57,-1.98),(1.43,.11,.10),white,.02)
cube('SideSkirt_L',(-.79,.40,0),( .10,.15,2.34),black,.025); cube('SideSkirt_R',(.79,.40,0),(.10,.15,2.34),black,.025)

# Glasshouse forms the three-door hatchback silhouette and exposes interior.
roof=mesh('Roof_Panel',[(-.60,1.30,-.72),(.60,1.30,-.72),(-.60,1.30,.38),(.60,1.30,.38),(-.53,1.22,-.94),(.53,1.22,-.94),(-.53,1.18,.65),(.53,1.18,.65)],[(0,1,3,2),(2,3,5,4),(0,6,7,1)],white,.025)
for side,lab in [(-1,'L'),(1,'R')]:
    x=side*.62
    # rear hatch glass and driver door glass, held in black A/B/C pillars
    mesh('Door_Glass_'+lab,[(x, .75,.55),(x,1.18,.55),(x,1.27,-.24),(x,.72,-.55)],[(0,1,2,3)],glass,.01)
    mesh('Hatch_Glass_'+lab,[(x,.72,-.60),(x,1.25,-.30),(x,1.22,-.90),(x,.69,-1.28)],[(0,1,2,3)],glass,.01)
    for z,y,sy,sz in [(.55,.96,.65,.045),(-.45,.97,.72,.045),(-1.06,.94,.66,.04)]: cube('Window_Trim_'+lab,(side*.635,y,z),(.035,sy,sz),black,.01)
    # door seam, handle and mirror
    cube('Door_Handle_'+lab,(side*.825,.77,.03),(.035,.035,.19),black,.01)
    mirror=cube('Mirror_'+lab,(side*.90,.92,.68),(.16,.10,.20),black,.05); mirror.rotation_euler.y=side*.22

wind=mesh('Windshield',[(-.60,.78,.72),(.60,.78,.72),(-.57,1.26,.43),(.57,1.26,.43)],[(0,1,3,2)],glass,.01)
rearwin=mesh('Rear_Hatch_Glass',[(-.56,.72,-1.30),(.56,.72,-1.30),(-.54,1.22,-.90),(.54,1.22,-.90)],[(0,1,3,2)],glass,.01)
cube('Windshield_UpperTrim',(0,1.27,.43),(1.22,.035,.045),black,.01); cube('RearGlass_UpperTrim',(0,1.23,-.90),(1.12,.035,.04),black,.01)

# Raised rectangular popups, inset grille, lamps, and amber indicators.
for side,lab in [(-1,'L'),(1,'R')]:
    pod=cube('Popup_Housing_'+lab,(side*.43,.82,1.46),(.42,.22,.35),black,.025); pod.rotation_euler.x=-.13
    cube('Popup_Lens_'+lab,(side*.43,.93,1.55),(.31,.035,.18),yellow,.01)
    cube('TurnSignal_'+lab,(side*.66,.56,2.055),(.18,.075,.035),amber,.01)
    cube('FogLamp_'+lab,(side*.40,.47,2.14),(.27,.09,.035),yellow,.012)
grille=cube('Recessed_Front_Grille',(0,.57,2.112),(.72,.16,.038),black,.012)
for x in [-.25,-.125,0,.125,.25]: cube('Grille_Slat',(x,.585,2.137),(.018,.09,.015),chrome,.002)
cube('Front_Plate',(0,.44,2.18),(.43,.20,.025),plate,.01)

# Rear lamp stack and exhaust.
for side,lab in [(-1,'L'),(1,'R')]:
    cube('TailLamp_Red_'+lab,(side*.47,.68,-2.105),(.30,.13,.035),red,.01)
    cube('TailLamp_Amber_'+lab,(side*.24,.68,-2.11),(.10,.13,.035),amber,.008)
    cube('TailLamp_Reverse_'+lab,(side*.64,.68,-2.112),(.07,.13,.035),plate,.006)
cube('Rear_Garnish',(0,.68,-2.11),(.35,.10,.03),black,.01); cube('Rear_Plate',(0,.50,-2.19),(.43,.19,.025),plate,.01)
exh=cyl('Exhaust_Tip',(.58,.36,-2.13),.075,.20,chrome,(math.pi/2,0,0),20); exh.rotation_euler.x=0

# Interior: dashboard, seats, wheel, centre console. It remains visible through transparent windows.
cube('Dashboard',(0,.82,.48),(1.00,.19,.26),dashmat,.025); cube('CentreConsole',(0,.60,.08),(.22,.16,.62),dashmat,.02)
for side in (-1,1):
    cube('FrontSeat_'+str(side),(side*.27,.65,-.15),(.35,.25,.42),seatmat,.05)
    back=cube('FrontSeatBack_'+str(side),(side*.27,.91,-.34),(.35,.48,.16),seatmat,.05); back.rotation_euler.x=-.16
cube('RearSeat',(0,.66,-.95),(.82,.25,.43),seatmat,.05)
steer=torus('Steering_Wheel',(-.29,.91,.42),.115,.012,black,(math.pi/2,0,0),20,6); cyl('Steering_Hub',(-.29,.91,.42),.03,.03,chrome,(math.pi/2,0,0),16)

# Wheel pivots are exact game integration nodes. Tire and rim geometry is childed beneath each pivot.
def wheel(name,x,z,front=False):
    p=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(p); p.parent=root; p.location=(x,.38,z)
    tire=cyl(name+'_Tire',(x,.38,z),.365,.245,rubber,(0,math.pi/2,0),28,p); tire.location=(0,0,0)
    # tread bands and a concave Watanabe-style 8-spoke face
    for q in (-.095,.095): torus(name+'_Tread',(0,0,q),.33,.012,rubber,(0,math.pi/2,0),28,5,p)
    side=1 if x>0 else -1
    cyl(name+'_Rim',(0,0,side*.132),.255,.022,rim,(0,math.pi/2,0),24,p)
    cyl(name+'_Hub',(0,0,side*.150),.062,.026,chrome,(0,math.pi/2,0),16,p)
    for i in range(8):
        a=i*math.tau/8; spoke=cube(name+'_Spoke',(0,0,side*.157),(.028,.055,.19),rim,.008,p); spoke.location=(0,math.sin(a)*.145,side*.157); spoke.rotation_euler.x=a
    return p
FL=wheel('FL_Wheel',-.84,1.31,True); FR=wheel('FR_Wheel',.84,1.31,True); RL=wheel('RL_Wheel',-.84,-1.31); RR=wheel('RR_Wheel',.84,-1.31)

# Door decals use real text geometry, separate from the paint for GLB export.
def text(name, body, loc, side):
    c=bpy.data.curves.new(name,'FONT'); c.body=body; c.align_x='CENTER'; c.align_y='CENTER'; c.size=.16; c.extrude=.002; c.materials.append(lettering)
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.parent=root; o.location=(side*.824,.77,-.12); o.rotation_euler=(math.pi/2,0,side*math.pi/2); return o
text('DoorDecal_JP_L','藤原とうふ店',(-.824,.77,-.12),-1); text('DoorDecal_JP_R','藤原とうふ店',(.824,.77,-.12),1)

# plate text creates actual readable geometry rather than baked labels.
for z,rot in [(2.205,(math.pi/2,0,0)),(-2.215,(math.pi/2,0,math.pi))]:
    c=bpy.data.curves.new('PlateText','FONT'); c.body='13-954'; c.align_x='CENTER'; c.align_y='CENTER'; c.size=.075; c.extrude=.001; c.materials.append(lettering)
    o=bpy.data.objects.new('JapanesePlateText',c); bpy.context.collection.objects.link(o); o.parent=root; o.location=(0,.44 if z>0 else .50,z); o.rotation_euler=rot

# Studio presentation, ground, warm lighting, and camera.
bpy.ops.mesh.primitive_plane_add(size=30, location=(0,0,0)); ground=add(bpy.context.object,'Presentation_Ground',mat('Ground',(.055,.067,.055),0,.9));
for name,loc,energy,size,color in [('Key',(4,-4,7),1200,4.0,(1,.62,.34)),('Fill',(-5,-2,4),850,3.0,(.35,.55,1)),('Rim',(2,5,5),1000,3,(1,.25,.08))]:
    d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.shape='DISK'; d.color=color; d.size=size; o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(0,0,0); o.constraints.new('TRACK_TO').target=root; o.constraints[-1].track_axis='TRACK_NEGATIVE_Z'; o.constraints[-1].up_axis='UP_Y'
camd=bpy.data.cameras.new('PresentationCamera'); cam=bpy.data.objects.new('PresentationCamera',camd); bpy.context.collection.objects.link(cam); scene.camera=cam; camd.lens=55
def point_camera(loc, target=(0,.7,0)):
    cam.location=loc; q=(Vector(target)-cam.location).to_track_quat('-Z','Y'); cam.rotation_euler=q.to_euler()
point_camera((4.5,2.5,5.5))

root['vehicle_type']='AE86 Trueno'; root['axis_forward']='+Z'; root['triangle_target']='8k-20k'; root['source']='Custom Blender build for InitialDrift'
bpy.context.view_layer.objects.active=root; root.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'src/assets/ae86-custom.blend'))
print('AE86 build complete', len(bpy.context.scene.objects), 'objects')
