import React from 'react';
import TeacherTaskDispatchModal from './TeacherTaskDispatchModal';
import type { EditableTeachingTask, TaskConfigurationUpdate } from './teacherTaskConfiguration';

interface TeacherTaskConfigModalProps {
  task: EditableTeachingTask;
  onClose: () => void;
  onSave: (taskId: string, update: TaskConfigurationUpdate) => void;
}

export default function TeacherTaskConfigModal({ task, onClose, onSave }: TeacherTaskConfigModalProps) {
  return (
    <TeacherTaskDispatchModal
      isOpen
      editingTask={task}
      onClose={onClose}
      onSaveConfiguration={onSave}
    />
  );
}
