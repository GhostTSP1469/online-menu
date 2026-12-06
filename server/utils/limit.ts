import type {H3Event} from 'h3'

const buckets=new Map<string,number[]>()

export function clientIp(event:H3Event){
  const fwd=getRequestHeader(event,'x-forwarded-for')
  const last=fwd?.split(',').map(s=>s.trim()).filter(Boolean).pop()
  return last||event.node.req.socket?.remoteAddress||'local'
}

export function hit(key:string,max:number,windowMs:number){
  const now=Date.now()
  const list=(buckets.get(key)||[]).filter(t=>now-t<windowMs)
  if(list.length>=max){
    buckets.set(key,list)
    return Math.ceil((windowMs-(now-list[0]!))/60000)
  }
  list.push(now)
  buckets.set(key,list)
  if(buckets.size>20000)for(const [k,v] of buckets)if(!v.some(t=>now-t<windowMs))buckets.delete(k)
  return 0
}

export function limitBody(event:H3Event,max:number){
  const size=Number(getRequestHeader(event,'content-length')||0)
  if(size>max)throw bad(413,'Слишком большой запрос')
}
