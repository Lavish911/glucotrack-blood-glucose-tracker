import { useState, useCallback } from 'react';
import { deleteReading } from '../services/api';
import { formatDisplayDate } from '../utils/date';
import { getSlotLabel } from '../utils/readings';
import { extractApiErrorMessage } from '../utils/validation';

/**
 * Shared CRUD modal/dialog state and handlers used by Dashboard and Readings pages.
 */
export function useReadingActions({ onAfterMutation, defaultDate }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingReading, setEditingReading] = useState(null);
  const [defaultSlot, setDefaultSlot] = useState('MORNING');

  const [deletingReading, setDeletingReading] = useState(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [successMessage, setSuccessMessage] = useState('');

  const openCreateModal = useCallback((slot = 'MORNING') => {
    setEditingReading(null);
    setDefaultSlot(slot);
    setFormOpen(true);
  }, []);

  const openEditModal = useCallback((reading) => {
    setEditingReading(reading);
    setFormOpen(true);
  }, []);

  const closeFormModal = useCallback(() => {
    setFormOpen(false);
    setEditingReading(null);
  }, []);

  const handleFormSuccess = useCallback(
    async (_savedReading, action) => {
      setFormOpen(false);
      setEditingReading(null);
      setSuccessMessage(
        action === 'updated'
          ? 'Reading updated successfully.'
          : 'Reading logged successfully.',
      );
      await onAfterMutation();
    },
    [onAfterMutation],
  );

  const openDeleteConfirm = useCallback((reading) => {
    setDeletingReading(reading);
    setDeleteError('');
    setDeletePending(false);
  }, []);

  const closeDeleteConfirm = useCallback(() => {
    setDeletingReading(null);
    setDeleteError('');
    setDeletePending(false);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingReading || deletePending) return;

    setDeletePending(true);
    setDeleteError('');
    try {
      await deleteReading(deletingReading.id);
      setDeletingReading(null);
      setSuccessMessage('Reading deleted successfully.');
      await onAfterMutation();
    } catch (err) {
      setDeleteError(
        extractApiErrorMessage(
          err,
          'Unable to delete reading. Please try again.',
        ),
      );
    } finally {
      setDeletePending(false);
    }
  }, [deletingReading, deletePending, onAfterMutation]);

  return {
    formProps: {
      open: formOpen,
      initialReading: editingReading,
      defaultDate,
      defaultSlot,
      onSuccess: handleFormSuccess,
      onClose: closeFormModal,
    },
    confirmDialogProps: {
      open: Boolean(deletingReading),
      title: 'Delete reading?',
      description: deletingReading
        ? `This will permanently remove your ${getSlotLabel(deletingReading.slot)} reading (${deletingReading.glucoseLevel} mg/dL) from ${formatDisplayDate(deletingReading.date)}.`
        : '',
      confirmLabel: 'Delete reading',
      pending: deletePending,
      error: deleteError,
      onConfirm: handleConfirmDelete,
      onCancel: closeDeleteConfirm,
    },
    successMessage,
    clearSuccessMessage: () => setSuccessMessage(''),
    openCreateModal,
    openEditModal,
    openDeleteConfirm,
  };
}
