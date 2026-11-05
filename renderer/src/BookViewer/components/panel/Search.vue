<template>
  <!-- search -->
  <el-icon v-if="showTrigger" class="setting-icon" :title="t('search.title')" @click="searching = true" color="#ccc">
    <Search />
  </el-icon>
  <el-drawer v-model="searching" resizable :direction="direction" :title="t('search.title')" :with-header="false"
    :size="drawerSize">
    <el-input clearable v-model="searchText" size="small" :placeholder="t('search.placeholder')"
      :suffix-icon="searchText ? '' : Search" @keyup.enter="search" class="search" />
    <el-table :key="searchResult.length" :show-header="false" :data="searchResult" @cell-click="onNodeClick"
      height="calc(100% - 26px)" v-loading="searchingLoading">
      <el-table-column>
        <template #default="scope">
          <span>{{ scope.row.pre }}<mark class="search-match">{{ scope.row.match }}</mark>{{ scope.row.post }}</span>
        </template>
      </el-table-column>
    </el-table>
  </el-drawer>
</template>

<script setup lang="ts">
import { Search } from '@element-plus/icons-vue'
import useSearch from '@/hooks/useSearch'
import useDrawerSize from '@/hooks/useDrawerSize'
import { rendition } from '@/hooks/useRendition'
import { useI18n } from 'vue-i18n'

defineProps({
  showTrigger: { type: Boolean, default: true },
  direction: { type: String, default: 'rtl' },
})
const { t } = useI18n()
const drawerSize = useDrawerSize(400)
const { searching, searchText, searchingLoading, searchResult, search } = useSearch()
defineExpose({ open: () => (searching.value = true) })

const onNodeClick = (item) => {
  rendition.value.goTo?.(item.cfi)
}
</script>

<style scoped lang="scss">
.setting-icon {
  cursor: pointer;
  z-index: 5;
}

.search {
  width: 100%;
}

.setting-icon:hover {
  color: #409efc;
}

.search-match {
  color: orange;
  background: transparent;
}
</style>
