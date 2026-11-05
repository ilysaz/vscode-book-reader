<template>
  <!-- panel -->
  <div class="panel-box" :class="{ 'panel-box--compact': compact }">
    <Search v-if="showSearch" />
    <Bookmark ref="bookmark" :show-trigger="directBookmarks" />
    <Note ref="note" :show-trigger="directNotes" />
    <el-dropdown trigger="click" @command="openMore">
      <el-icon class="more-icon" :title="t('common.more')">
        <MoreFilled />
      </el-icon>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-if="!directBookmarks" command="bookmark">
            <el-icon><CollectionTag /></el-icon>{{ t('bookmark.title') }}
          </el-dropdown-item>
          <el-dropdown-item command="voice">
            <el-icon><Headset /></el-icon>{{ t('voice.title') }}
          </el-dropdown-item>
          <el-dropdown-item v-if="!directNotes" command="note">
            <el-icon><Notebook /></el-icon>{{ t('note.title') }}
          </el-dropdown-item>
          <el-dropdown-item command="info">
            <el-icon><WarningFilled /></el-icon>{{ t('info.title') }}
          </el-dropdown-item>
          <el-dropdown-item command="setting">
            <el-icon><SettingIcon /></el-icon>{{ t('settings.title') }}
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
    <el-icon v-if="showClose" class="panel-icon" :title="t('common.close')" @click="emit('close')">
      <Close />
    </el-icon>
    <Voice ref="voice" :show-trigger="false" />
    <Info ref="info" :show-trigger="false" />
    <Setting ref="setting" :show-trigger="false" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  Close,
  CollectionTag,
  Headset,
  MoreFilled,
  Notebook,
  Setting as SettingIcon,
  WarningFilled,
} from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import Search from './Search.vue'
import Info from './Info.vue'
import Setting from './Setting/Setting.vue'
import Bookmark from './Bookmark.vue'
import Note from './Note.vue'
import Voice from './Voice.vue'

defineProps({
  showClose: { type: Boolean, default: false },
  showSearch: { type: Boolean, default: true },
  directBookmarks: { type: Boolean, default: true },
  directNotes: { type: Boolean, default: true },
  compact: { type: Boolean, default: false },
})
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const bookmark = ref<{ open: () => void }>()
const note = ref<{ open: () => void }>()
const voice = ref<{ open: () => void }>()
const info = ref<{ open: () => void }>()
const setting = ref<{ open: () => void }>()

const openMore = (command: string) => {
  if (command === 'bookmark') bookmark.value?.open()
  if (command === 'voice') voice.value?.open()
  if (command === 'note') note.value?.open()
  if (command === 'info') info.value?.open()
  if (command === 'setting') setting.value?.open()
}
</script>
<style scoped>
/* panel */
.panel-box {
  position: absolute;
  top: 1rem;
  right: 1rem;
  display: flex;
  gap: 5px;
}

.panel-box--compact {
  top: 5px;
  right: 5px;
  gap: 3px;
}

.more-icon,
.panel-icon {
  cursor: pointer;
  z-index: 5;
  color: var(--vscode-icon-foreground, #ccc);
}

.more-icon:hover,
.panel-icon:hover {
  color: var(--vscode-focusBorder, #409efc);
}
</style>
