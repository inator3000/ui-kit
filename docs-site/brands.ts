// Every Inator's brand, as its App.vue hands it to createInatorTheme: the
// docs show a component the way that application shows it.
export type Brand = { id: string; name: string; primary: string; primaryHover: string; primaryPressed: string }

export const brands: Brand[] = [
  { id: 'thinginator', name: 'Thinginator', primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' },
  { id: 'cheatinator', name: 'Cheatinator', primary: '#e7e800', primaryHover: '#f4f54d', primaryPressed: '#bfc000' },
  { id: 'dashinator', name: 'Dashinator', primary: '#f472b6', primaryHover: '#f9a8d4', primaryPressed: '#ec4899' },
  { id: 'familyinator', name: 'Familyinator', primary: '#8b9ef7', primaryHover: '#a5b4fa', primaryPressed: '#6f82e6' },
  { id: 'fitnessinator', name: 'Fitnessinator', primary: '#a3e635', primaryHover: '#bef264', primaryPressed: '#84cc16' },
  { id: 'cookinator', name: 'Cookinator', primary: '#5cbf6e', primaryHover: '#74cc84', primaryPressed: '#49a65a' },
  { id: 'healthinator', name: 'Healthinator', primary: '#fb7185', primaryHover: '#fda4af', primaryPressed: '#e11d48' },
  { id: 'moneyinator', name: 'Moneyinator', primary: '#fbbf24', primaryHover: '#fcd34d', primaryPressed: '#f59e0b' },
  { id: 'todoinator', name: 'Todoinator', primary: '#d87557', primaryHover: '#e08b70', primaryPressed: '#b85f45' },
  { id: 'steaminator', name: 'Steaminator', primary: '#63e2b7', primaryHover: '#7fe8c2', primaryPressed: '#36ad8a' },
  { id: 'movieinator', name: 'Movieinator', primary: '#a78bfa', primaryHover: '#bca5fc', primaryPressed: '#9370f5' },
  { id: 'mailinator', name: 'Mailinator', primary: '#70c0e8', primaryHover: '#8fcdee', primaryPressed: '#5aabd6' },
  { id: 'netruninator', name: 'Netruninator', primary: '#22d3ee', primaryHover: '#67e8f9', primaryPressed: '#0891b2' },
]
