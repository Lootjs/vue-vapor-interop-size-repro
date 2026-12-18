<script setup vapor>
import { ref } from 'vue'
import Child from './Child.vue'

const value = ref(10)
</script>

<template>
  <div>Hello world {{ value }}</div>
  <Child />
</template>
