<script setup>
import { ref, defineAsyncComponent } from 'vue'

const Child = defineAsyncComponent(() => import('./Child.vue'))
const value = ref(10)
</script>

<template>
  <div>Hello world {{ value }}</div>
  <Child />
</template>
