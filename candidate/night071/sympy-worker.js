// Dedicated worker. User and model input are data, never Python source to execute.
const base='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
async function start(){
 importScripts(base+'pyodide.js')
 const py=await loadPyodide({indexURL:base})
 await py.loadPackage('sympy')
 const calculate=py.runPython(String.raw`
import ast, re, sympy as s
x = s.Symbol('x', real=True)

def math_result(mode, source):
    code = source.strip().replace('^','**').replace('×','*').replace('÷','/').replace('−','-')
    if len(code)>220 or not re.fullmatch(r'[ 0-9a-z.+*/()=%-]+',code) or '//' in code:
        raise ValueError()
    # A suffixed percentage is an exact ratio, never Python remainder.
    code = re.sub(r'(?<![\w.])(\d+(?:\.\d*)?|\.\d+)\s*%',r'(\1/100)',code)
    if '%' in code: raise ValueError()
    symbolic = mode in ('solve','expand','factor','simplify')
    def parse(part):
        part=part.strip()
        root=ast.parse(part,mode='eval').body
        if len(list(ast.walk(root)))>90: raise ValueError()
        def build(n):
            if isinstance(n,ast.Constant) and type(n.value) in (int,float):
                raw=ast.get_source_segment(part,n)
                if not re.fullmatch(r'\d+(?:\.\d*)?|\.\d+',raw) or len(raw)>24: raise ValueError()
                return s.Rational(raw)
            if isinstance(n,ast.Name):
                if n.id=='x' and symbolic: return x
                if n.id=='pi' and not symbolic: return s.pi
            if isinstance(n,ast.UnaryOp):
                if isinstance(n.op,ast.USub): return -build(n.operand)
                if isinstance(n.op,ast.UAdd): return build(n.operand)
            if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and len(n.args)==1 and not n.keywords and not symbolic:
                a=build(n.args[0])
                if n.func.id=='sqrt' and a.is_nonnegative is True: return s.sqrt(a)
                if n.func.id=='abs': return s.Abs(a)
            if isinstance(n,ast.BinOp):
                a,b=build(n.left),build(n.right)
                if isinstance(n.op,ast.Add): return a+b
                if isinstance(n.op,ast.Sub): return a-b
                if isinstance(n.op,ast.Mult): return a*b
                if isinstance(n.op,ast.Div):
                    if b.has(x) or b.is_zero is not False: raise ValueError()
                    return a/b
                if isinstance(n.op,ast.Pow) and b.is_Integer and abs(b)<= (12 if symbolic else 100):
                    if a.is_zero and b<=0 or a.has(x) and b<0: raise ValueError()
                    if a.is_Rational and max(int(a.p).bit_length(),int(a.q).bit_length())*abs(b)>4096: raise ValueError()
                    return a**b
            raise ValueError()
        return build(root)
    if mode=='solve':
        left,right=code.split('=')
        expr=parse(left)-parse(right)
        if s.degree(expr,x)>2: raise ValueError()
        roots=s.solveset(expr,x,domain=s.S.Reals)
        if roots==s.S.Reals: return 'All real numbers'
        if roots==s.EmptySet: return 'No real solution'
        return 'x = '+', '.join(map(str,roots))
    value=parse(code)
    if symbolic:
        if s.degree(value,x)>24: raise ValueError()
        return str({'factor':s.factor,'expand':s.expand,'simplify':s.simplify}[mode](value))
    if value.is_real is not True or value.is_finite is not True: raise ValueError()
    if value.is_Integer: return str(value)
    if value.is_Rational:
        for places in range(1,19):
            scaled=abs(value)*10**places
            if scaled.is_Integer:
                digits=str(scaled).zfill(places+1)
                return ('-' if value<0 else '')+digits[:-places]+'.'+digits[-places:]
    return str(value)+' ≈ '+str(s.N(value,12))
math_result
`)
 self.onmessage=({data})=>{
  try{
   const answer=calculate(data.mode,data.expression)
   if(answer.length>800)throw Error()
   self.postMessage({answer})
  }catch{self.postMessage({invalid:true})}
 }
 self.postMessage({ready:true})
}
start().catch(()=>self.postMessage({offline:true}))
