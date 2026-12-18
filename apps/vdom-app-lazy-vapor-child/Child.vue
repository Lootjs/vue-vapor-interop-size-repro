<script setup vapor>
import { ref } from 'vue'

const show = ref(true)
const items = ref([1, 2, 3])
</script>

<template>
  <ul v-if="show">
    <li v-for="item in items" :key="item">Item {{ item }}</li>
  </ul>
  <p v-else>Empty</p>
</template>
