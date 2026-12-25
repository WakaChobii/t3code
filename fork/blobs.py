# prep: write curl config for blobs of a commit missing locally; verify: hash with git and compare
import subprocess,sys,os,urllib.parse
mode,repo,ref,work=sys.argv[1:5]
env=dict(os.environ,GIT_NO_LAZY_FETCH="1")
def git(*a,inp=None): return subprocess.run(["git","-C",repo,*a],input=inp,capture_output=True,check=True,env=env).stdout
want={}
for e in git("ls-tree","-r","-z",ref).split(b"\0"):
    if not e: continue
    meta,path=e.split(b"\t",1); m,t,sha=meta.split()
    if t==b"blob" and not path.startswith(b".repos/"): want.setdefault(sha.decode(),path.decode())
out=git("cat-file","--batch-check","--batch-all-objects")
have={l.split()[0].decode() for l in out.splitlines()}
miss={s:p for s,p in want.items() if s not in have}
f=os.path.join(work,"files"); os.makedirs(f,exist_ok=True)
if mode=="prep":
    miss={s:p for s,p in miss.items() if not os.path.exists(os.path.join(f,s))}
    with open(os.path.join(work,"cfg"),"w",newline="\n") as c:
        for s,p in miss.items():
            c.write('url = "https://raw.githubusercontent.com/pingdotgg/t3code/%s/%s"\noutput = "%s"\n'%(ref,urllib.parse.quote(p),(f+"/"+s).replace("\\","/")))
    print("unique",len(want),"to download",len(miss))
else:
    got=[s for s in miss if os.path.exists(os.path.join(f,s))]
    r=git("hash-object","-w","--no-filters","--stdin-paths",inp="\n".join(os.path.join(f,s).replace("\\","/") for s in got).encode()).split() if got else []
    bad=[s for s,h in zip(got,r) if h.decode()!=s]
    for s in bad: os.remove(os.path.join(f,s))
    print("verified",len(got)-len(bad),"mismatched",len(bad),"still missing",len(miss)-len(got),[miss[b] for b in bad][:5])
