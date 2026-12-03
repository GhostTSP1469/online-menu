export default defineNuxtPlugin(nuxtApp=>{
  let io:IntersectionObserver|undefined
  const get=()=>{
    if(!io)io=new IntersectionObserver(es=>{
      for(const e of es){
        if(!e.isIntersecting)continue
        e.target.classList.add('in')
        io!.unobserve(e.target)
      }
    },{rootMargin:'0px 0px -8% 0px',threshold:.05})
    return io
  }
  nuxtApp.vueApp.directive('reveal',{
    getSSRProps:()=>({}),
    mounted(el:HTMLElement,b){
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
      el.classList.add('rv')
      el.style.setProperty('--d',(b.value||0)+'ms')
      get().observe(el)
    },
    unmounted(el:HTMLElement){io?.unobserve(el)}
  })
})
