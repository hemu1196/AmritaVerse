#!/usr/bin/env python3
"""Blender 4.x full exterior authoring from the bundled OSM footprint snapshot.
Run from repo root: blender -b --python pipeline/build_v91_architecture.py
Optional: AMRITAVERSE_BLEND_DIR=/path/to/editable blender -b --python ...
All elevations except the photo-referenced AB1 front are illustrative.
"""
import json, math, os, struct
from pathlib import Path
import bpy
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / 'public/models'
DATA = json.loads((ROOT / 'public/geojson/campus-metrics.geojson').read_text())
SPECS = [
    ('way/380925364', 'ab1-complete', 15.5, 4, True),
    ('way/380702789', 'ab2-complete', 16.0, 4, False),
    ('way/380829415', 'ab3-complete', 16.0, 4, False),
]
FEATURES = {f['id']: f for f in DATA['features']}
def local(lon, lat):
    return ((lon-76.8997)*math.pi/180*6371008.8*math.cos(math.radians(10.9036)),
            (lat-10.9036)*math.pi/180*6371008.8)
def centroid(poly):
    cross = [a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1])]
    s=sum(cross)
    return tuple(sum((a[i]+b[i])*c for a,b,c in zip(poly,poly[1:]+poly[:1],cross))/(3*s) for i in (0,1))
def mat(name, rgb, rough=.8, metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    m.diffuse_color=(*rgb,1)
    return m

class Batch:
    def __init__(self, material):
        self.material=material; self.vertices=[]; self.faces=[]
    def add(self, verts, faces):
        start=len(self.vertices); self.vertices.extend(verts)
        self.faces.extend(tuple(start+i for i in f) for f in faces)
    def box(self, pos, dims, ang=0):
        x,y,z=pos; w,d,h=dims
        co,si=math.cos(ang),math.sin(ang)
        v=[]
        for zz in (-h/2,h/2):
            for xx,yy in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]:
                v.append((x+xx*co-yy*si,y+xx*si+yy*co,z+zz))
        self.add(v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    def emit(self):
        if not self.faces:return
        mesh=bpy.data.meshes.new(self.material.name)
        mesh.from_pydata(self.vertices,[],self.faces);mesh.update()
        uv=mesh.uv_layers.new(name='Metric UV')
        for p in mesh.polygons:
            n=p.normal
            for i in p.loop_indices:
                v=mesh.vertices[mesh.loops[i].vertex_index].co
                uv.data[i].uv=(v.x/3 if abs(n.x)<.7 else v.y/3, v.y/3 if abs(n.z)>.7 else v.z/3)
        obj=bpy.data.objects.new(self.material.name,mesh)
        bpy.context.collection.objects.link(obj); mesh.materials.append(self.material)

def build(spec):
    building_id, slug, h, floors, flagship=spec
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f=FEATURES[building_id]; ring=f['geometry']['coordinates'][0]
    p=[local(*v) for v in (ring[:-1] if ring[0]==ring[-1] else ring)]
    cx,cy=centroid(p); pts=[(x-cx,y-cy) for x,y in p]
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(pts,pts[1:]+pts[:1]))<0: pts.reverse()
    footprint_pts=pts[:]
    if flagship:
        # The OSM outline includes the projecting public porch. Do not extrude
        # that central projection as a four-storey wall in front of the portico.
        sx,sy=local(*FEATURES['node/10845289548']['geometry']['coordinates'])
        dx,dy=sx-cx,sy-cy; mag=math.hypot(dx,dy); fx,fy=dx/mag,dy/mag
        lateral=lambda x,y: x*(-fy)+y*fx
        forward=lambda x,y: x*fx+y*fy
        pts=[(x-fx*(forward(x,y)-30.5),y-fy*(forward(x,y)-30.5))
             if abs(lateral(x,y))<12 and forward(x,y)>35 else (x,y) for x,y in pts]
    # All discrete facade components are batched by material rather than per window.
    palette={
      'plaster':((.77,.58,.44) if flagship else (.81,.72,.59),.86,0),
      'cream':((.91,.87,.77),.83,0),
      'terracotta':((.58,.16,.075),.82,0),
      'roof':((.53,.52,.48),.94,0),
      'shadow':((.075,.06,.052),.92,0),
      'glass':((.11,.235,.29),.24,.24),
      'frame':((.39,.27,.19),.62,0),
      'stone':((.40,.37,.32),.89,0)}
    batches={k:Batch(mat(k,*v)) for k,v in palette.items()}
    # Exact footprint extrusion: no bounding-box approximation of wings.
    n=len(pts); verts=[(x,y,z) for z in (0,h) for x,y in pts]
    batches['plaster'].add(verts,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    top=[Vector((x,y,h)) for x,y in pts]
    triangles=tessellate_polygon([top])
    # Blender API returns index triples in 4.x.
    def point(v): return tuple(top[v]) if isinstance(v,int) else tuple(v)
    for tri in triangles:
        batches['roof'].add([point(v) for v in tri],[(0,1,2)])
    for a,b in zip(pts,pts[1:]+pts[:1]):
        dx,dy=b[0]-a[0],b[1]-a[1]; length=math.hypot(dx,dy)
        if length<.05:continue
        ux,uy=dx/length,dy/length; nx,ny=uy,-ux; ang=math.atan2(dy,dx)
        def edgequad(kind, along, off, z, width, height):
            verts=[(a[0]+ux*(along+u)+nx*off,a[1]+uy*(along+u)+ny*off,z+v)
                   for u,v in [(-width/2,-height/2),(width/2,-height/2),(width/2,height/2),(-width/2,height/2)]]
            batches[kind].add(verts,[(0,1,2,3)])
        def edgebox(kind, along, off, z, width, depth, height):
            batches[kind].box((a[0]+ux*along+nx*off,a[1]+uy*along+ny*off,z),(width,depth,height),ang)
        edgebox('stone',length/2,.03,.3,length,.25,.6)
        edgebox('cream',length/2,.04,h+.40,length,.26,.8)
        if flagship:
            # Sloped terracotta eave strip, leaving central flat roofs intact.
            v=[(a[0]+nx*.42,a[1]+ny*.42,h+.26),(b[0]+nx*.42,b[1]+ny*.42,h+.26),
               (b[0]-nx*1.05,b[1]-ny*1.05,h+1.10),(a[0]-nx*1.05,a[1]-ny*1.05,h+1.10)]
            batches['terracotta'].add(v,[(0,1,2,3)])
        else: edgebox('terracotta',length/2,.07,h+.82,length,.42,.22)
        for floor in range(1,floors):
            edgebox('cream',length/2,.09,h*floor/floors,length,.39,.28)
        if length<3.2:continue
        bays=max(1,int(length/(3.65 if flagship else 3.9)))
        pitch=length/bays
        for i in range(bays):
            x=(i+.5)*pitch
            w=min(1.85,pitch*.64); fh=h/floors; wh=min(1.9,fh*.56)
            for floor in range(floors):
                z=(floor+.53)*fh
                edgequad('shadow',x,.065,z,w+.18,wh+.17)
                edgequad('glass',x,.095,z,w,wh)
                # Real projecting sill and frame; glazing is recessed relative to the trim.
                for sign in (-1,1):
                    edgequad('frame',x+sign*w/2,.23,z,.09,wh+.17)
                    edgequad('frame',x,.23,z+sign*wh/2,w,.09)
                edgequad('frame',x,.23,z,.055,wh)
                edgebox('cream',x,.18,z-wh/2-.12,w+.27,.45,.15)
            if i%2==0: edgebox('cream',i*pitch+.18,.10,h/2,.27,.30,h-.6)
    # Illustrative solar modules on flat roofs; avoid the footprint boundary and AB1 portico.
    def inside(x,y):
        return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]
                   for a,b in zip(pts,pts[1:]+pts[:1]))%2==1
    if not flagship:
        solar=Batch(mat('PV panels',(.025,.065,.12),.30,.35))
        count=0
        for ix in range(math.ceil(min(x for x,y in pts)/7), math.floor(max(x for x,y in pts)/7)+1):
            for iy in range(math.ceil(min(y for x,y in pts)/5), math.floor(max(y for x,y in pts)/5)+1):
                x,y=ix*7,iy*5
                if count>=90 or not all(inside(x+dx,y+dy) for dx in (-3.1,3.1) for dy in (-2.4,2.4)):continue
                solar.box((x,y,h+.33),(4.6,2.4,.14))
                count+=1
        solar.emit()

    if flagship:
        # Low plinth follows the complete outline, including the porch under the
        # original portico; upper storeys preserve the visible building silhouette.
        nn=len(footprint_pts)
        vv=[(x,y,z) for z in (0,.24) for x,y in footprint_pts]
        batches['stone'].add(vv,[(i,(i+1)%nn,(i+1)%nn+nn,i+nn) for i in range(nn)])
        pp=[Vector((x,y,.24)) for x,y in footprint_pts]
        for tri in tessellate_polygon([pp]):
            batches['stone'].add([tuple(pp[v]) if isinstance(v,int) else tuple(v) for v in tri],[(0,1,2)])
    for batch in batches.values(): batch.emit()
    if flagship:
        # Import our own existing authored portico; transform into this full-building asset.
        before=set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(MODELS/'academic/ab1-flagship.glb'))
        s=FEATURES['node/10845289548']['geometry']['coordinates']
        sx,sy=local(*s); dx,dy=sx-cx,sy-cy; mag=math.hypot(dx,dy)
        fx,fy=dx/mag,dy/mag
        # In Blender incoming glTF +Z faces -Y. Rotate it toward the statue.
        rot=math.atan2(fx,-fy)
        transform=Matrix.Translation(Vector((fx*20.0,fy*20.0,0)))@Matrix.Rotation(rot,4,'Z')
        for obj in set(bpy.data.objects)-before:
            if obj.parent is None: obj.matrix_world=transform@obj.matrix_world
    path=MODELS/'academic'/f'{slug}.glb'
    edit=os.getenv('AMRITAVERSE_BLEND_DIR')
    if edit:
        Path(edit).mkdir(parents=True,exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(edit)/f'{slug}.blend'))
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,export_apply=True)
    raw=path.read_bytes(); size=struct.unpack_from('<I',raw,12)[0]; doc=json.loads(raw[20:20+size])
    verts=tris=0
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            verts+=doc['accessors'][prim['attributes']['POSITION']]['count']
            tris+=doc['accessors'][prim['indices']]['count']//3
    out={
      'id':f'academic/{slug}','name':f['properties']['name']+' — full exterior',
      'file':f'models/academic/{slug}.glb','enabled':True,'buildingId':building_id,
      'replacesNames':(['procedural-ab1-wings','procedural-ab1-portico'] if flagship else [f'building-shell-{building_id}',f'building-details-{building_id}']),
      'centerLocal':{'x':cx,'z':-cy},'footprint':[[x,-y] for x,y in p],
      'heightM':24.137 if flagship else h+.93,'bytes':len(raw),'vertices':verts,'triangles':tris,
      'status':'Live original exterior; OSM footprint, estimated elevations and facade detail, not surveyed',
      'license':'Original AmritaVerse asset (MIT); OpenStreetMap contributors (ODbL) footprint',
      'source':'Bundled OSM campus-metrics.geojson and existing AmritaVerse AB1 photo-reference portico' if flagship else 'Bundled OSM campus-metrics.geojson; illustrative exterior'
    }
    print(f'{slug}: {len(raw):,} bytes, {tris:,} triangles')
    return out
def main():
    entries=[build(s) for s in SPECS]
    p=MODELS/'manifest.json'; manifest=json.loads(p.read_text())
    ids={e['id'] for e in entries}
    old=[e for e in manifest['models'] if e['id'] not in ids]
    for e in old:
        if e['id']=='academic/ab1-flagship':
            e['enabled']=False; e['status']='Staged source portico included in full AB1 GLB'
    manifest['version']='9.1.0';manifest['models']=entries+old
    p.write_text(json.dumps(manifest,indent=2)+'\n')
if __name__=='__main__': main()
