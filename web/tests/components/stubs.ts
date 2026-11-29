import { defineComponent, h } from 'vue'

/** NuxtLink simplifié : un <a> dont le href reprend le chemin et le mois. */
export const NuxtLink = defineComponent({
  props: { to: { type: [String, Object], required: true } },
  setup(props, { slots, attrs }) {
    return () => {
      const to = props.to as string | { path: string, query?: Record<string, string> }
      const href = typeof to === 'string' ? to : to.path + (to.query && Object.keys(to.query).length ? `?${new URLSearchParams(to.query)}` : '')
      return h('a', { ...attrs, href }, slots.default?.())
    }
  },
})
