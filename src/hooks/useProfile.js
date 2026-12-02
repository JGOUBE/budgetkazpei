import { useState, useEffect } from "react"
import { supabase } from "../services/supabase"

function cleanProfileUpdates(updates = {}) {
  return {
    ...updates,

    age:
      updates.age === "" || updates.age === null || updates.age === undefined
        ? null
        : Number(updates.age),

    nombre_enfants:
      updates.nombre_enfants === "" ||
      updates.nombre_enfants === null ||
      updates.nombre_enfants === undefined
        ? null
        : Number(updates.nombre_enfants),

    revenus_foyer:
      updates.revenus_foyer === "" ||
      updates.revenus_foyer === null ||
      updates.revenus_foyer === undefined
        ? null
        : Number(updates.revenus_foyer),

    revenus_details:
      updates.revenus_details && typeof updates.revenus_details === "object"
        ? updates.revenus_details
        : updates.revenus_details ?? null,

    etudiant: Boolean(updates.etudiant),
    retraite: Boolean(updates.retraite),
    handicap: Boolean(updates.handicap),
    allocataire_caf: Boolean(updates.allocataire_caf),
    permis_conduire: Boolean(updates.permis_conduire),
    vehicule_personnel: Boolean(updates.vehicule_personnel),
  }
}

export function useProfile(userId) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!userId) {
      setProfile(null)
      setLoading(false)
      return
    }

    let disposed = false
    let inFlight = false
    async function fetchProfile(initial = false) {
      if (disposed || inFlight) return
      inFlight = true
      if (initial) setLoading(true)
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", userId)
          .single()
        if (disposed) return
        if (error) {
          console.error("Erreur chargement profil:", error)
          if (initial) setProfile(null)
        } else {
          setProfile(data)
        }
      } catch (error) {
        if (!disposed && initial) setProfile(null)
        console.error("Erreur chargement profil:", error)
      } finally {
        inFlight = false
        if (!disposed) setLoading(false)
      }
    }

    setProfile(null)
    fetchProfile(true)
    const refresh = () => { if (document.visibilityState !== "hidden") fetchProfile() }
    window.addEventListener("focus", refresh)
    window.addEventListener("pageshow", refresh)
    window.addEventListener("online", refresh)
    document.addEventListener("visibilitychange", refresh)
    const timer = window.setInterval(refresh, 30000)
    return () => {
      disposed = true
      window.clearInterval(timer)
      window.removeEventListener("focus", refresh)
      window.removeEventListener("pageshow", refresh)
      window.removeEventListener("online", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [userId])

  useEffect(() => {
    if (!userId || typeof window === "undefined") return

    function handleProfileUpdated(event) {
      const nextProfile = event.detail || {}
      if (nextProfile.id && nextProfile.id !== userId) return
      setProfile(current => ({ ...(current || {}), ...nextProfile }))
    }

    window.addEventListener("budgetkazpei:profile-updated", handleProfileUpdated)
    return () => window.removeEventListener("budgetkazpei:profile-updated", handleProfileUpdated)
  }, [userId])

  async function updateProfile(updates) {
    setSaving(true)

    const cleanedUpdates = cleanProfileUpdates(updates)

    const { data, error } = await supabase
      .from("profiles")
      .update(cleanedUpdates)
      .eq("id", userId)
      .select()
      .single()

    if (error) {
      console.error("Erreur mise à jour profil:", error)
      setSaving(false)
      throw error
    }

    setProfile(data)
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("budgetkazpei:profile-updated", { detail: data }))
    }
    setSaving(false)
    return data
  }

  async function uploadAvatar(file) {
    const ext = file.name.split(".").pop()
    const path = `${userId}/avatar.${ext}`

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true })

    if (uploadError) throw uploadError

    const { data } = supabase.storage.from("avatars").getPublicUrl(path)
    const avatarUrl = data.publicUrl + "?t=" + Date.now()

    await updateProfile({ avatar_url: avatarUrl })
    return avatarUrl
  }

  return { profile, loading, saving, updateProfile, uploadAvatar }
}
