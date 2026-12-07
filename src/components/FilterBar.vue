<template>
  <div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm font-medium text-stone-500 mr-1 inline-flex items-center gap-1.5">
        <Filter :size="14" />
        Filter
      </span>

      <button
        @click="selectLanguage(null)"
        class="px-3.5 py-1.5 border text-sm font-semibold transition-colors duration-150"
        :class="!selectedLanguage ? 'text-white' : 'bg-paper border-line text-ink hover:border-stone-400'"
        :style="!selectedLanguage ? { backgroundColor: '#1b211d', borderColor: '#1b211d' } : {}"
      >
        All Languages
      </button>

      <button
        v-for="lang in languages"
        :key="lang.id"
        @click="selectLanguage(lang.id)"
        class="inline-flex items-center gap-1.5 px-3.5 py-1.5 border text-sm font-semibold transition-colors duration-150"
        :class="selectedLanguage === lang.id ? 'text-white' : 'bg-paper border-line text-ink hover:border-stone-400'"
        :style="selectedLanguage === lang.id ? { backgroundColor: lang.color, borderColor: lang.color } : {}"
      >
        <span v-if="selectedLanguage !== lang.id" class="w-2 h-2" :style="{ backgroundColor: lang.color }"></span>
        {{ nameFor(lang.id) }}
      </button>
    </div>

    <div v-if="selectedLanguage && selectedLanguageObj" class="mt-3 flex flex-wrap items-center gap-2 animate-fade-up">
      <span class="text-sm font-medium text-stone-500 mr-1">Types</span>

      <button
        v-for="type in selectedLanguageObj.types"
        :key="type"
        @click="toggleType(type)"
        class="px-3.5 py-1.5 border text-sm font-semibold transition-colors duration-150 capitalize"
        :class="selectedTypes.includes(type) ? 'text-white' : 'bg-paper border-line text-ink hover:border-stone-400'"
        :style="selectedTypes.includes(type) ? { backgroundColor: selectedLanguageObj.color } : {}"
      >
        {{ type }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Filter } from 'lucide-vue-next'
import { useLanguageLookup } from '../composables/useLanguageLookup.js'

const props = defineProps({
  languages: {
    type: Array,
    required: true
  }
})

const emit = defineEmits(['filter-change'])

const { nameFor, languageFor } = useLanguageLookup(() => props.languages)

const selectedLanguage = ref(null)
const selectedTypes = ref([])

const selectedLanguageObj = computed(() => {
  return languageFor(selectedLanguage.value)
})

const selectLanguage = (langId) => {
  selectedLanguage.value = langId
  selectedTypes.value = []
  emitFilter()
}

const toggleType = (type) => {
  const index = selectedTypes.value.indexOf(type)
  if (index > -1) {
    selectedTypes.value.splice(index, 1)
  } else {
    selectedTypes.value.push(type)
  }
  emitFilter()
}

const emitFilter = () => {
  emit('filter-change', {
    language: selectedLanguage.value,
    types: [...selectedTypes.value]
  })
}

watch(() => props.languages, () => {
  if (selectedLanguage.value && !languageFor(selectedLanguage.value)) {
    selectedLanguage.value = null
    selectedTypes.value = []
    emitFilter()
  }
}, { deep: true })
</script>
