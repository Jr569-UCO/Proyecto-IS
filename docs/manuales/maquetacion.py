"""Maquetación A4: texto seleccionable, tablas paginadas, índice y enlaces PDF."""
from pathlib import Path
import html
import math
import cairo
import gi
gi.require_version('Pango', '1.0')
gi.require_version('PangoCairo', '1.0')
from gi.repository import Pango, PangoCairo

W, H, M = 595.276, 841.89, 49
CW, TOP, BOTTOM = W - 2*M, 62, H - 53
COLORS = {'ink':'252636', 'muted':'606174', 'brand':'392750', 'accent':'ae822e',
          'light':'f2eff6', 'line':'dcd6e4', 'white':'ffffff'}

def color(ctx, value):
    value = COLORS.get(value, value)
    ctx.set_source_rgb(*(int(value[i:i+2],16)/255 for i in (0,2,4)))

def layout(ctx, text, width, size=10.4, bold=False):
    item = PangoCairo.create_layout(ctx)
    PangoCairo.context_set_resolution(item.get_context(),72)
    font = Pango.FontDescription('DejaVu Sans')
    font.set_absolute_size(size*Pango.SCALE)
    font.set_weight(Pango.Weight.BOLD if bold else Pango.Weight.NORMAL)
    item.set_font_description(font)
    item.set_width(int(width*Pango.SCALE))
    item.set_wrap(Pango.WrapMode.WORD_CHAR)
    item.set_spacing(int(size*.27*Pango.SCALE))
    item.set_text(str(text),-1)
    return item, item.get_size()[1]/Pango.SCALE

def label(ctx, text, x, y, width, size=10.4, bold=False, ink='ink', center=False):
    item, height = layout(ctx, text, width, size, bold)
    if center: item.set_alignment(Pango.Alignment.CENTER)
    color(ctx,ink)
    ctx.move_to(x,y)
    PangoCairo.show_layout(ctx,item)
    return height

class Book:
    def __init__(self, path, title, equipo, known=None, total=0):
        self.surface = cairo.PDFSurface(str(path),W,H)
        for field,value in [(cairo.PDFMetadata.TITLE,title+' · Equipo '+equipo['grupo']),
                            (cairo.PDFMetadata.AUTHOR,'; '.join(equipo['integrantes'])),
                            (cairo.PDFMetadata.SUBJECT,equipo['proyecto'])]:
            self.surface.set_metadata(field,value)
        self.ctx=cairo.Context(self.surface)
        self.title=title; self.equipo=equipo; self.known=known or {}; self.total=total
        self.page=0; self.y=TOP; self.section=''; self.positions={}; self.bounds=[]; self.links=[]

    def rect(self,x,y,w,h,ink):
        color(self.ctx,ink); self.ctx.rectangle(x,y,w,h); self.ctx.fill()

    def text(self,text,x,y,width=CW,size=10.4,bold=False,ink='ink',center=False):
        return label(self.ctx,text,x,y,width,size,bold,ink,center)

    def footer(self):
        if self.page==1:return
        self.rect(M,H-39,CW,.5,'line')
        self.text('SG-CICT · Equipo '+self.equipo['grupo']+' · v'+self.equipo['version'],M,H-29,CW-85,7.5,ink='muted')
        self.text(str(self.page)+((' / '+str(self.total)) if self.total else ''),W-M-65,H-29,65,8,ink='muted')

    def newpage(self,section=None):
        if self.page:self.footer();self.ctx.show_page()
        self.page+=1;self.y=TOP
        if section:self.section=section
        self.rect(0,0,W,H,'white')
        if self.page>1:
            self.text(self.title.upper(),M,25,250,7.3,True,ink='brand')
            self.text(self.section,W-M-235,25,235,7.3,ink='muted')
            self.rect(M,45,CW,.6,'line')

    def ensure(self,h):
        if h>BOTTOM-TOP:raise ValueError('Bloque demasiado alto: '+str(h))
        if self.y+h>BOTTOM:self.newpage()

    def bound(self,kind,y,h):
        if y<TOP-.1 or y+h>BOTTOM+.1:raise ValueError(f'Desbordamiento {kind} página {self.page}: {y}+{h}')
        self.bounds.append([self.page,kind,round(y,2),round(h,2)])

    def anchor(self,name):
        self.positions[name]=self.page
        self.ctx.tag_begin(cairo.TAG_DEST,f"name='{name}' x={M} y={self.y}")
        self.ctx.tag_end(cairo.TAG_DEST)

    def link(self,target,x,y,w,h,internal=False):
        attr=('dest' if internal else 'uri')
        safe=target.replace('\\','\\\\').replace("'","\\'")
        self.ctx.tag_begin(cairo.TAG_LINK,f"{attr}='{safe}' rect=[{x} {y} {w} {h}]")
        self.ctx.tag_end(cairo.TAG_LINK)
        self.links.append(target)

    def cover(self,date):
        e=self.equipo
        self.newpage()
        self.rect(0,0,W,12,'brand')
        self.rect(M,79,72,5,'accent')
        self.text(e['entidad_destinataria'],M,102,CW,12,True,ink='brand')
        self.text(e['entidad_desarrolladora'],M,128,CW,10,ink='muted')
        self.text(self.title,M,203,CW,33,True,ink='brand')
        self.text(e['proyecto'],M,262,CW,17,True)
        self.text('Versión '+e['version']+' · Grupo '+e['grupo']+' · Curso '+e['curso'],M,342,CW,11,True)
        self.text('Edición documental: '+date,M,371,CW,10.5,ink='muted')
        self.rect(M,423,CW,1,'line')
        self.text('INTEGRANTES',M,449,CW,9.5,True,ink='brand')
        for i,name in enumerate(e['integrantes']):self.text(name,M,479+i*29,CW,12)
        self.text('Ingeniería del Software · Grado en Ingeniería Informática',M,640,CW,10.2)
        self.text('Entidad desarrolladora académica; no se atribuye una razón social mercantil al equipo.',M,672,CW,9,ink='muted')
        self.text('Revisión de formato Moodle y validación del equipo pendientes.\nConsulta el control documental y las condiciones de cierre.',M,725,CW,9.2,ink='muted')

    def toc(self,chapters):
        self.newpage('Índice')
        self.text('Índice',M,self.y,CW,24,True,ink='brand');self.y+=49
        for b in chapters:
            title=b['title'];_,hh=layout(self.ctx,title,CW-50,10.3)
            self.ensure(hh+16)
            self.text(title,M,self.y,CW-50,10.3)
            self.text(str(self.known.get(b['id'],'—')),W-M-35,self.y,35,10.3,True,ink='brand')
            self.link(b['id'],M,self.y,CW,hh+8,True);self.y+=hh+16

    def chapter(self,b):
        self.newpage(b['title']);self.anchor(b['id'])
        self.surface.add_outline(cairo.PDF_OUTLINE_ROOT,b['title'],f"dest='{b['id']}'",cairo.PDFOutlineFlags(0))
        hh=self.text(b['title'],M,self.y,CW,22,True,ink='brand');self.y+=hh+18
        self.rect(M,self.y,CW,1,'line');self.y+=20

    def paragraph(self,text):
        _,hh=layout(self.ctx,text,CW)
        self.ensure(hh+12);self.bound('p',self.y,hh)
        self.text(text,M,self.y);self.y+=hh+12

    def heading(self,text):
        _,hh=layout(self.ctx,text,CW,13,True)
        self.ensure(hh+65);self.y+=8
        self.bound('h',self.y,hh);self.text(text,M,self.y,CW,13,True,ink='brand');self.y+=hh+11

    def table(self,headers,rows,widths=None,size=8.7):
        widths=[CW*n for n in (widths or ([.28,.72] if len(headers)==2 else [1/len(headers)]*len(headers)))]
        def height(cells,bold=False):return max(layout(self.ctx,c,widths[i]-14,size,bold)[1] for i,c in enumerate(cells))+16
        def row(cells,header=False,index=0):
            hh=height(cells,header)
            self.ensure(hh);self.bound('table',self.y,hh)
            self.rect(M,self.y,CW,hh,'brand' if header else ('light' if index%2==0 else 'white'))
            x=M
            for i,c in enumerate(cells):self.text(c,x+7,self.y+8,widths[i]-14,size,header,ink='white' if header else 'ink');x+=widths[i]
            self.y+=hh
        if not rows:return
        self.ensure(height(headers,True)+height(rows[0]));row(headers,True)
        for i,cells in enumerate(rows):
            if self.y+height(cells)>BOTTOM:self.newpage();row(headers,True)
            row(cells,index=i)
        self.y+=13

    def url(self,label_,url):
        _,hh=layout(self.ctx,label_+'\n'+url,CW,9.2)
        self.ensure(hh+12);self.bound('link',self.y,hh)
        self.text(label_+'\n'+url,M,self.y,CW,9.2,ink='brand')
        self.link(url,M,self.y,CW,hh);self.y+=hh+12

    def figure(self,path,caption,maxheight=440):
        surface=cairo.ImageSurface.create_from_png(str(path))
        scale=min(CW/surface.get_width(),maxheight/surface.get_height())
        ww,hh=surface.get_width()*scale,surface.get_height()*scale
        _,cc=layout(self.ctx,caption,CW,9)
        self.ensure(hh+cc+24);self.bound('figure',self.y,hh+cc+8)
        self.ctx.save();self.ctx.translate(M+(CW-ww)/2,self.y);self.ctx.scale(scale,scale)
        self.ctx.set_source_surface(surface);self.ctx.paint();self.ctx.restore()
        self.y+=hh+8;self.text(caption,M,self.y,CW,9,ink='muted');self.y+=cc+16

    def finish(self):
        self.footer();self.surface.finish()

def write_pdf(path,title,equipo,blocks,date):
    chapters=[b for b in blocks if b['kind']=='chapter']
    known={};total=0
    for pass_ in range(3):
        book=Book(path,title,equipo,known,total)
        book.cover(date);book.toc(chapters)
        for b in blocks:
            kind=b['kind']
            if kind=='chapter':book.chapter(b)
            elif kind=='p':book.paragraph(b['text'])
            elif kind=='h':book.heading(b['text'])
            elif kind=='table':book.table(b['headers'],b['rows'],b.get('widths'),b.get('size',8.7))
            elif kind=='url':book.url(b['label'],b['url'])
            elif kind=='figure':book.figure(b['path'],b['caption'],b.get('maxheight',440))
            else:raise ValueError(kind)
        book.finish()
        stable=known==book.positions and total==book.page
        known=book.positions;total=book.page
        if stable:break
    else:raise ValueError('Índice no convergente')
    return {'paginas':book.page,'capitulos':book.positions,'enlaces':sorted(set(book.links)),
            'bloques_verificados':len(book.bounds)}
