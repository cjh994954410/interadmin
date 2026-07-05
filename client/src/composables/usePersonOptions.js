/**
 * Shared composable — fetch and cache person/user options for autocomplete.
 * Used by: Dashboard, Requirements, Erp, Materials (4 identical copies eliminated).
 */
import { ref } from "vue";
import { users } from "../api";

const personOptions = ref([]);
let loaded = false;

export function usePersonOptions() {
  async function fetch() {
    if (loaded) return;
    try {
      const res = await users.list();
      const data = res.data.data || res.data;
      personOptions.value = (data || []).map((u) => ({
        value: u.name,
        label: u.name,
      }));
      loaded = true;
    } catch (_) {
      // keep empty options on error
    }
  }

  return { personOptions, fetch };
}
