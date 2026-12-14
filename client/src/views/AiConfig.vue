<template>
  <div class="ai-config-page">
    <AiConfigEditor />
  </div>
</template>

<script setup>
// AI 助手配置页：不受模块权限控制，登录用户均可访问与修改
import AiConfigEditor from "@/components/admin/AiConfigEditor.vue";
</script>

<style scoped>
.ai-config-page {
  padding: 4px 0;
}
</style>
