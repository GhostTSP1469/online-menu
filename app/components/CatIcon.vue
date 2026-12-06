<script setup lang="ts">
import i0 from '@phosphor-icons/core/assets/light/leaf-light.svg?raw'
import i1 from '@phosphor-icons/core/assets/light/bowl-steam-light.svg?raw'
import i2 from '@phosphor-icons/core/assets/light/chef-hat-light.svg?raw'
import i3 from '@phosphor-icons/core/assets/light/flame-light.svg?raw'
import i4 from '@phosphor-icons/core/assets/light/cow-light.svg?raw'
import i5 from '@phosphor-icons/core/assets/light/fish-light.svg?raw'
import i6 from '@phosphor-icons/core/assets/light/fork-knife-light.svg?raw'
import i7 from '@phosphor-icons/core/assets/light/pizza-light.svg?raw'
import i8 from '@phosphor-icons/core/assets/light/hamburger-light.svg?raw'
import i9 from '@phosphor-icons/core/assets/light/bread-light.svg?raw'
import i10 from '@phosphor-icons/core/assets/light/popcorn-light.svg?raw'
import i11 from '@phosphor-icons/core/assets/light/cooking-pot-light.svg?raw'
import i12 from '@phosphor-icons/core/assets/light/carrot-light.svg?raw'
import i13 from '@phosphor-icons/core/assets/light/cake-light.svg?raw'
import i14 from '@phosphor-icons/core/assets/light/fish-simple-light.svg?raw'
import i15 from '@phosphor-icons/core/assets/light/pint-glass-light.svg?raw'
import i16 from '@phosphor-icons/core/assets/light/tea-bag-light.svg?raw'
import i17 from '@phosphor-icons/core/assets/light/orange-slice-light.svg?raw'
import base from '@phosphor-icons/core/assets/light/fork-knife-light.svg?raw'
const map:Record<string,string>={salads:i0,soups:i1,main:i2,shashlik:i3,steak:i4,fish:i5,pasta:i6,pizza:i7,burgers:i8,sandwiches:i9,crunches:i10,potato:i11,sides:i12,desserts:i13,rolls:i14,drinks:i15,tea:i16,lemonades:i17}
const props=defineProps<{id:string}>()
const svg=computed(()=>map[props.id]||base)
</script>

<template>
  <span class="ci" aria-hidden="true" v-html="svg"/>
</template>

<style scoped>
.ci{display:inline-grid;place-items:center}
.ci :deep(svg){width:1em;height:1em;fill:currentColor}
</style>
