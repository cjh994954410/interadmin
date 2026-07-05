<template>
  <template v-if="$route.name === 'Login'">
    <router-view />
  </template>
  <AppLayout v-else>
    <router-view v-slot="{ Component, route }">
      <Transition name="page">
        <component :is="Component" :key="route.fullPath" />
      </Transition>
    </router-view>
  </AppLayout>
</template>

<script setup>
import AppLayout from "./components/AppLayout.vue";
</script>

<style>
.page-enter-active,
.page-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.22s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.page-leave-to {
  opacity: 0;
}
</style>
