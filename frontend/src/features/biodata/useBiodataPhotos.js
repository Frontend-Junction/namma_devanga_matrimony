import { useEffect, useRef, useState } from "react";

import { MAX_PROFILE_PHOTOS, validatePhoto } from "./biodataValidation.js";

const initialSelection = {
  photos: [],
  primaryPhotoId: null,
};

export default function useBiodataPhotos() {
  const [selection, setSelection] = useState(initialSelection);

  const [photoError, setPhotoError] = useState("");

  const selectionRef = useRef(initialSelection);

  const nextIdRef = useRef(0);

  function updateSelection(photos, primaryPhotoId) {
    const nextSelection = {
      photos,
      primaryPhotoId,
    };

    selectionRef.current = nextSelection;

    setSelection(nextSelection);
  }

  // ========================================
  // Add only one photo at a time
  // ========================================

  function addPhoto(file) {
    if (!file) {
      return;
    }

    const current = selectionRef.current;

    if (current.photos.length >= MAX_PROFILE_PHOTOS) {
      setPhotoError("Maximum 3 photos are allowed.");

      return;
    }

    const error = validatePhoto(file);

    if (error) {
      setPhotoError(error);
      return;
    }

    // Prevent selecting the same file twice.

    const isDuplicate = current.photos.some(
      (photo) =>
        photo.file.name === file.name &&
        photo.file.size === file.size &&
        photo.file.lastModified === file.lastModified,
    );

    if (isDuplicate) {
      setPhotoError("This photo has already been selected.");

      return;
    }

    let previewUrl;

    try {
      previewUrl = URL.createObjectURL(file);
    } catch {
      setPhotoError("Unable to preview this photo.");

      return;
    }

    const newPhoto = {
      id: String(++nextIdRef.current),
      file,
      url: previewUrl,
    };

    const updatedPhotos = [...current.photos, newPhoto];

    // Automatically assign first photo
    // as the primary photo.

    const primaryPhotoId = current.primaryPhotoId ?? newPhoto.id;

    updateSelection(updatedPhotos, primaryPhotoId);

    setPhotoError("");
  }

  // ========================================
  // Delete photo
  // ========================================

  function removePhoto(id) {
    const current = selectionRef.current;

    const selectedPhoto = current.photos.find((photo) => photo.id === id);

    if (!selectedPhoto) {
      return;
    }

    URL.revokeObjectURL(selectedPhoto.url);

    const updatedPhotos = current.photos.filter((photo) => photo.id !== id);

    // If primary photo is deleted,
    // assign the first remaining photo.

    const primaryPhotoId =
      current.primaryPhotoId === id
        ? (updatedPhotos[0]?.id ?? null)
        : current.primaryPhotoId;

    updateSelection(updatedPhotos, primaryPhotoId);

    setPhotoError("");
  }

  // ========================================
  // Make primary photo
  // ========================================

  function setPrimaryPhoto(id) {
    const current = selectionRef.current;

    const photoExists = current.photos.some((photo) => photo.id === id);

    if (!photoExists) {
      return;
    }

    updateSelection(current.photos, id);

    setPhotoError("");
  }

  // ========================================
  // Clear all photos
  // ========================================

  function clearPhotos() {
    selectionRef.current.photos.forEach((photo) => {
      URL.revokeObjectURL(photo.url);
    });

    updateSelection([], null);

    setPhotoError("");
  }

  function clearPhotoError() {
    setPhotoError("");
  }

  // ========================================
  // Cleanup temporary preview URLs
  // ========================================

  useEffect(() => {
    return () => {
      selectionRef.current.photos.forEach((photo) => {
        URL.revokeObjectURL(photo.url);
      });
    };
  }, []);

  return {
    photos: selection.photos,

    primaryPhotoId: selection.primaryPhotoId,

    photoError,

    addPhoto,
    removePhoto,
    setPrimaryPhoto,
    clearPhotos,
    clearPhotoError,
  };
}
