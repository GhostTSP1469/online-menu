<script setup lang="ts">
const route=useRoute()
const theme=useThemeStore()
const ownChrome=computed(()=>route.meta.chrome==='own')
</script>

<template>
    <div class="h-dvh flex flex-col">
        <template v-if="!ownChrome">
            <LvBar v-if="theme.name==='loyverse'"/>
            <AppHeader v-else/>
        </template>
        <main class="flex-1 flex flex-col min-h-0 overflow-auto">
            <slot/>
        </main>
    </div>
</template>
