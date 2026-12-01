<script setup lang="ts">
import type {ThemeName} from '~/stores/theme'
import {themeNames} from '~/stores/theme'

defineOptions({inheritAttrs:false})

const theme=useThemeStore()
const auth=useAuthStore()
const route=useRoute()
const open=ref(false)
const names:ThemeName[]=['loyverse','rkeeper','premium']

async function choose(name:ThemeName){
    open.value=false
    if(name===theme.name){
        return
    }
    theme.set(name)
    if(name!=='loyverse'&&route.path.startsWith('/sale')){
        await navigateTo('/')
        return
    }
    if(name==='loyverse'&&route.path==='/'&&(auth.can('order.create')||auth.can('pay'))){
        await navigateTo('/sale')
    }
}
</script>

<template>
    <div class="ts">
        <button type="button" v-bind="$attrs" :aria-label="'Режим: '+themeNames[theme.name]" :aria-expanded="open" @click="open=!open">{{themeNames[theme.name]}} ▾</button>
        <div v-if="open" class="ts-back" @click="open=false"></div>
        <div v-if="open" class="ts-menu" role="menu" aria-label="Режим кассы">
            <button v-for="name in names" :key="name" type="button" role="menuitemradio" class="ts-item" :aria-checked="theme.name===name" @click="choose(name)">{{themeNames[name]}}</button>
        </div>
    </div>
</template>
