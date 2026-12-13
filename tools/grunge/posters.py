"""expands R, G into the long selectors and puts the block in place of the two old ones (or of itself, when run again)"""
import re
p='skins/grunge.css'; s=open(p,encoding='utf-8',newline='').read(); nl='\r\n' if '\r\n' in s else '\n'; s=s.replace('\r\n','\n')
SK='[data-skin="grunge"]'; NOT='.embedded,.beta,.zen'
G=f'{SK}[data-pg="games"]:not({NOT},:has(#gamestage:not([hidden])))'; R=f'{SK}[data-pg="resources"]:not({NOT})'; L='[data-mode="light"]'
SCREEN='''radial-gradient(circle,color-mix(in srgb,var(--gr-deep) 62%,var(--gr-red)) 0 1.5px,transparent 2px) 0 0/6px 6px,
    radial-gradient(circle,color-mix(in srgb,var(--gr-deep) 62%,var(--gr-red)) 0 1.5px,transparent 2px) 3px 3px/6px 6px,
    linear-gradient(var(--gr-red),var(--gr-red))'''
TM='''linear-gradient(#000,#000) 100% 100%/calc(100% - var(--gr-px0)) calc(100% - var(--gr-py0)) no-repeat,var(--gr-plate) 0 0/cover no-repeat content-box border-box'''
css=''.join(open('tools/grunge/'+f,encoding='utf-8').read() for f in ('posters.css','posters-2.css','posters-3.css'))
PL='''linear-gradient(#000,#000) 0 100%/100% calc(100% - var(--ca-py) - 20px) no-repeat,linear-gradient(#000,#000) 50% var(--ca-py)/calc(100% - 40px) 21px no-repeat,radial-gradient(circle at 20px 20px,#000 19.5px,#0000 20px) 0 var(--ca-py)/20px 20px no-repeat,radial-gradient(circle at 0 20px,#000 19.5px,#0000 20px) 100% var(--ca-py)/20px 20px no-repeat'''
css=css.replace('%PL%',PL).replace('%SCREEN%',SCREEN).replace('%TM%',TM)
css=re.sub(r'(?m)(^|[\s,}])RL(?=[ {])',lambda m:m[1]+R.replace(SK,SK+L),css); css=re.sub(r'(?m)(^|[\s,}])GL(?=[ {])',lambda m:m[1]+G.replace(SK,SK+L),css)
for t,pg in (('CA','calendar'),('FP','free'),('TI','timetable'),('TF','themes'),('RV','revision'),('FI','finder'),('MJ','mahjong'),('NT','notes')):
    X=f'{SK}[data-pg="{pg}"]:not({NOT}'+(',:has(#gamestage:not([hidden]))' if t=='RV' else '')+')'
    css=re.sub(r'(?m)(^|[\s,}])'+t+r' :is\(([^()]*::[^()]*)\)\{',lambda m:m[1]+','.join(X+' '+q for q in m[2].split(','))+'{',css)      # (:is() takes no pseudo-elements)
    css=re.sub(r'(?m)(^|[\s,}])'+t+r'L(?=[ {])',lambda m:m[1]+X.replace(SK,SK+L),css); css=re.sub(r'(?m)(^|[\s,}])'+t+r'(?=[ {])',lambda m:m[1]+X,css)
css=re.sub(r'(?m)(^|[\s,}])R(?=[ {])',lambda m:m[1]+R,css); css=re.sub(r'(?m)(^|[\s,}])G(?=[ {])',lambda m:m[1]+G,css)
A='/* ══ Resources and Games: posters of their own'; Z='/* ══ (the posters end) ══ */\n'
if A in s: i=s.index(A); j=s.index(Z)+len(Z)
else: i=s.index('/* Resources: a tower block from below'); j=s.index('/* sharper screens get the sheet')
s=s[:i]+css.strip()+'\n'+Z+('\n' if A not in s else '')+s[j:]
assert s.count('{')==s.count('}'),(s.count('{'),s.count('}'))
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n',nl)); print(len(s))
