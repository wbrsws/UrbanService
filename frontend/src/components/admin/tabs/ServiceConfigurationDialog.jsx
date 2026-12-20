
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';

import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';

import axiosClient from '../../../api/axiosClient';

const SECTIONS = [
  'Packages & Variants',
  'Add-ons',
  'Service Information',
  'FAQs',
  'Gallery',
  'Related Services',
];

const EMPTY_FORM = {
  group_name: '',
  description: '',
  selection_type: 'SINGLE',
  pricing_mode: 'NONE',
  is_required: false,
  min_selections: 0,
  max_selections: 1,
  display_order: 0,

  option_name: '',
  price_value: 0,
  duration_adjustment_mins: 0,

  addon_name: '',
  scope: '',
  price: 0,
  duration_mins: '',
  pricing_type: 'FIXED',
  max_quantity: 1,

  section_type: 'INCLUSION',
  title: '',
  question: '',
  answer: '',

  media_type: 'IMAGE',
  media_url: '',
  thumbnail_url: '',
  caption: '',

  related_service_id: '',
};

const INFORMATION_TYPES = [
  'INCLUSION',
  'EXCLUSION',
  'PROVIDER_RESPONSIBILITY',
  'CUSTOMER_RESPONSIBILITY',
  'GUARANTEE',
  'WARRANTY',
  'CANCELLATION_POLICY',
  'PREPARATION',
];

const INFORMATION_LABELS = {
  INCLUSION: 'Inclusions',
  EXCLUSION: 'Exclusions',
  PROVIDER_RESPONSIBILITY: 'Provider Responsibilities',
  CUSTOMER_RESPONSIBILITY: 'Customer Responsibilities',
  GUARANTEE: 'Guarantee',
  WARRANTY: 'Warranty',
  CANCELLATION_POLICY: 'Cancellation Policy',
  PREPARATION: 'Preparation Instructions',
};

function toBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  return value === 1 || value === '1' || value === 'true';
}

function SectionEmpty({ children }) {
  return (
    <Alert
      severity="info"
      sx={{
        mt: 2,
        borderRadius: 2,
        alignItems: 'center',
      }}
    >
      {children}
    </Alert>
  );
}

function ActionButtons({ onEdit, onDelete }) {
  return (
    <Stack direction="row" spacing={0.5}>
      <IconButton
        size="small"
        color="primary"
        onClick={onEdit}
        aria-label="Edit"
      >
        <EditIcon fontSize="small" />
      </IconButton>

      <IconButton
        size="small"
        color="error"
        onClick={onDelete}
        aria-label="Delete"
      >
        <DeleteOutlineIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

export default function ServiceConfigurationDialog({
  open,
  service,
  onClose,
}) {
  const [activeSection, setActiveSection] = useState(0);
  const [data, setData] = useState(null);
  const [relatedServiceOptions, setRelatedServiceOptions] = useState([]);
  const [relatedOptionsLoading, setRelatedOptionsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const serviceId = service?.id;

  const loadDetails = async () => {
    if (!serviceId) return;

    setLoading(true);
    setError('');

    try {
      const response = await axiosClient.get(
        `/services/admin/${serviceId}/configuration`
      );

      const result =
        response.data.configuration ||
        response.data.service ||
        response.data;

      setData(result);
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Unable to load service configuration.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !serviceId) return;

    setActiveSection(0);
    setNotice('');
    setEditor(null);
    loadDetails();
    loadRelatedServiceOptions();
  }, [open, serviceId]);

  const optionGroups = data?.option_groups || [];
  const addons = data?.addons || [];
  const information = data?.information || [];
  const faqs = data?.faqs || [];
  const gallery = data?.gallery || [];
  const related = data?.related_services || [];

  // Load related-service choices directly from the backend. The services
  // prop is retained as a fallback for older parent components.
  const activeServices = relatedServiceOptions;

  const loadRelatedServiceOptions = async () => {
    if (!serviceId) {
      setRelatedServiceOptions([]);
      return;
    }

    setRelatedOptionsLoading(true);
    try {
      const response = await axiosClient.get(
        `/services/admin/${serviceId}/related-options`
      );

      const options =
        response.data?.services ||
        response.data?.options ||
        [];

      setRelatedServiceOptions(
        Array.isArray(options)
          ? options.filter(
              (item) =>
                String(item.id) !== String(serviceId) &&
                item.is_active !== false
            )
          : []
      );
    } catch (err) {
      // Keep the parent-provided list as a fallback, but surface the API error.
      setError(
        err.response?.data?.message ||
        'Unable to load available related services.'
      );
      setRelatedServiceOptions([]);
    } finally {
      setRelatedOptionsLoading(false);
    }
  };

  const startAdd = (type, extra = {}) => {
    setError('');
    setEditor({
      type,
      mode: 'create',
      id: null,
      ...extra,
    });
    setForm({
      ...EMPTY_FORM,
      ...extra.initialValues,
    });
  };

  const startEdit = (type, item, extra = {}) => {
    setError('');
    setEditor({
      type,
      mode: 'edit',
      id: item.id,
      ...extra,
    });
    setForm({
      ...EMPTY_FORM,
      ...item,
      ...(type === 'group'
        ? { is_required: toBoolean(item.is_required) }
        : {}),
      ...(item.is_active !== undefined
        ? { is_active: toBoolean(item.is_active, true) }
        : {}),
      ...extra.initialValues,
    });
  };

  const closeEditor = () => {
    if (saving) return;
    setEditor(null);
    setForm(EMPTY_FORM);
  };

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const apiPath = (type) => {
    const base = `/services/admin/${serviceId}`;

    const paths = {
      group: `${base}/groups`,
      option: `${base}/options`,
      addon: `${base}/addons`,
      information: `${base}/information`,
      faq: `${base}/faqs`,
      media: `${base}/media`,
      related: `${base}/related`,
    };

    return paths[type];
  };

  const saveRecord = async () => {
    if (!editor) return;

    setError('');
    setNotice('');

    const {
      type,
      mode,
      id,
      groupId,
    } = editor;

    let payload = {};

    switch (type) {
      case 'group':
        payload = {
          group_name: form.group_name.trim(),
          description: form.description,
          selection_type: form.selection_type,
          pricing_mode: form.pricing_mode,
          is_required: toBoolean(form.is_required),
          min_selections: Number(form.min_selections),
          max_selections: Number(form.max_selections),
          display_order: Number(form.display_order),
        };
        break;

      case 'option':
        payload = {
          option_name: form.option_name.trim(),
          description: form.description,
          price_value: Number(form.price_value),
          duration_adjustment_mins:
            Number(form.duration_adjustment_mins),
          is_active: form.is_active ?? true,
          display_order: Number(form.display_order),
        };
        break;

      case 'addon':
        payload = {
          addon_name: form.addon_name.trim(),
          description: form.description,
          scope: form.scope,
          price: Number(form.price),
          duration_mins:
            form.duration_mins === ''
              ? null
              : Number(form.duration_mins),
          pricing_type: form.pricing_type,
          max_quantity: Number(form.max_quantity),
          display_order: Number(form.display_order),
        };
        break;

      case 'information':
        payload = {
          section_type: form.section_type,
          title: form.title.trim(),
          description: form.description,
          display_order: Number(form.display_order),
          is_active: form.is_active ?? true,
        };
        break;

      case 'faq':
        payload = {
          question: form.question.trim(),
          answer: form.answer.trim(),
          display_order: Number(form.display_order),
          is_active: form.is_active ?? true,
        };
        break;

      case 'media':
        payload = {
          media_type: form.media_type,
          media_url: form.media_url.trim(),
          thumbnail_url: form.thumbnail_url || null,
          caption: form.caption,
          display_order: Number(form.display_order),
          is_active: form.is_active ?? true,
        };
        break;

      case 'related':
        payload = {
          related_service_id: Number(form.related_service_id),
          display_order: Number(form.display_order),
        };
        break;

      default:
        return;
    }

    if (
      type === 'group' &&
      (!payload.group_name ||
        payload.min_selections < 0 ||
        payload.max_selections < 1 ||
        payload.min_selections > payload.max_selections ||
        (payload.selection_type === 'SINGLE' && payload.max_selections !== 1) ||
        (payload.is_required && payload.min_selections < 1))
    ) {
      setError('Please check the option group name and selection limits.');
      return;
    }

    if (type === 'option' && !payload.option_name) {
      setError('Option name is required.');
      return;
    }

    if (type === 'addon' && !payload.addon_name) {
      setError('Add-on name is required.');
      return;
    }

    if (type === 'information' && !payload.title) {
      setError('Title is required.');
      return;
    }

    if (type === 'faq' && (!payload.question || !payload.answer)) {
      setError('Both question and answer are required.');
      return;
    }

    if (type === 'media' && !payload.media_url) {
      setError('Media URL is required.');
      return;
    }

    if (
      type === 'related' &&
      (!payload.related_service_id ||
        payload.related_service_id === Number(serviceId))
    ) {
      setError('Select a different service.');
      return;
    }

    setSaving(true);

    try {
      let path = apiPath(type);

      if (type === 'option' && mode === 'create') {
        path = `${apiPath('group')}/${groupId}/options`;
      } else if (type === 'option' && mode === 'edit') {
        path = `${apiPath('option')}/${id}`;
      } else if (type !== 'related' && mode === 'edit') {
        path = `${path}/${id}`;
      }

      if (type === 'related') {
        await axiosClient.post(path, payload);
      } else if (mode === 'create') {
        await axiosClient.post(path, payload);
      } else {
        await axiosClient.put(path, payload);
      }

      setEditor(null);
      setForm(EMPTY_FORM);
      setNotice('Configuration saved successfully.');
      await loadDetails();
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Unable to save configuration.'
      );
    } finally {
      setSaving(false);
    }
  };

  
const deleteRecord = async (type, id, extra = {}) => {
  const labels = {
    group: 'option group and all its options',
    option: 'service option',
    addon: 'add-on',
    information: 'service information',
    faq: 'FAQ',
    media: 'gallery item',
    related: 'related-service association',
  };

  const label = labels[type] || 'configuration';

  const confirmed = window.confirm(
    `Are you sure you want to permanently delete this ${label}?\n\nThis action cannot be undone.`
  );

  if (!confirmed) return;

  setError('');
  setNotice('');

  try {
    let path = `${apiPath(type)}/${id}`;

    if (type === 'option') {
      path = `${apiPath('option')}/${id}`;
    }

    if (type === 'related') {
      path = `${apiPath('related')}/${extra.relatedServiceId}`;
    }

    await axiosClient.delete(path);

    setNotice(
      `${label.charAt(0).toUpperCase() + label.slice(1)} permanently deleted.`
    );

    await loadDetails();
  } catch (err) {
    setError(
      err.response?.data?.message ||
      err.response?.data?.error ||
      `Unable to delete ${label}.`
    );
  }
};


  const editorTitle = () => {
    const names = {
      group: 'Option Group',
      option: 'Service Option',
      addon: 'Add-on',
      information: 'Service Information',
      faq: 'Frequently Asked Question',
      media: 'Gallery Media',
      related: 'Related Service',
    };

    return `${editor?.mode === 'edit' ? 'Edit' : 'Add'} ${
      names[editor?.type] || 'Configuration'
    }`;
  };

  const field = (
    name,
    label,
    options = {}
  ) => (
    <TextField
      fullWidth
      size="small"
      label={label}
      value={form[name] ?? ''}
      onChange={(event) =>
        updateField(name, event.target.value)
      }
      {...options}
    />
  );

  const numberField = (name, label, minimum = 0) =>
    field(name, label, {
      type: 'number',
      inputProps: { min: minimum },
    });

  const renderEditorFields = () => {
    if (!editor) return null;

    switch (editor.type) {
      case 'group':
        return (
          <>
            {field('group_name', 'Group Name *', { required: true })}
            {field('description', 'Description', { multiline: true, rows: 2 })}

            {field('selection_type', 'Selection Type', {
              select: true,
              children: [
                <MenuItem key="SINGLE" value="SINGLE">Single Selection</MenuItem>,
                <MenuItem key="MULTIPLE" value="MULTIPLE">Multiple Selection</MenuItem>,
              ],
            })}

            {field('pricing_mode', 'Pricing Mode', {
  select: true,
  children: [
    <MenuItem key="NONE" value="NONE">
      No Additional Price
    </MenuItem>,
    <MenuItem key="BASE_PRICE" value="BASE_PRICE">
      Package Price
    </MenuItem>,
    <MenuItem key="ADJUSTMENT" value="ADJUSTMENT">
      Additional Price Adjustment
    </MenuItem>,
  ],
})}

<Alert
  severity="info"
  sx={{ borderRadius: 2, mt: 1 }}
>
  {form.pricing_mode === 'BASE_PRICE' && (
    <>
      Each option has its own complete package price.
      The selected option replaces the service base price.
      Example: Basic ₹599 or Standard ₹899.
    </>
  )}

  {form.pricing_mode === 'ADJUSTMENT' && (
    <>
      The selected option amount is added to the original
      service price. Example: ₹800 + ₹200 = ₹1,000.
    </>
  )}

  {form.pricing_mode === 'NONE' && (
    <>
      Options do not change the service price.
      Use this for choices that are included in the service.
    </>
  )}
</Alert>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {numberField('min_selections', 'Minimum Selections')}
              {numberField('max_selections', 'Maximum Selections', 1)}
              {numberField('display_order', 'Display Order')}
            </Stack>

            {field('is_required', 'Required?', {
  select: true,
  children: [
    <MenuItem key="true" value={true}>
      Yes
    </MenuItem>,
    <MenuItem key="false" value={false}>
      No
    </MenuItem>,
  ],
  onChange: (event) => {
    const required = event.target.value;

    setForm((previous) => ({
      ...previous,
      is_required: required,
      min_selections: required
        ? Math.max(1, Number(previous.min_selections) || 0)
        : previous.min_selections,
    }));
  },
})}
          </>
        );

      case 'option':


      
        return (
          <>
            {field('option_name', 'Option Name *', { required: true })}
            {field('description', 'Description', { multiline: true, rows: 2 })}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {numberField('price_value', 'Price (₹)')}
              {numberField('duration_adjustment_mins', 'Duration Adjustment (mins)')}
              {numberField('display_order', 'Display Order')}
            </Stack>
          </>
        );

      case 'addon':
        return (
          <>
            {field('addon_name', 'Add-on Name *', { required: true })}
            {field('description', 'Description', { multiline: true, rows: 2 })}
            {field('scope', 'Scope')}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {numberField('price', 'Price (₹)')}
              {numberField('duration_mins', 'Duration (mins)')}
            </Stack>
            {field('pricing_type', 'Pricing Type', {
              select: true,
              children: [
                <MenuItem key="FIXED" value="FIXED">Fixed</MenuItem>,
                <MenuItem key="PER_UNIT" value="PER_UNIT">Per Unit</MenuItem>,
              ],
            })}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              {numberField('max_quantity', 'Maximum Quantity', 1)}
              {numberField('display_order', 'Display Order')}
            </Stack>
          </>
        );

      case 'information':
        return (
          <>
            {field('section_type', 'Information Type', {
              select: true,
              children: INFORMATION_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {INFORMATION_LABELS[type] || type.replaceAll('_', ' ')}
                </MenuItem>
              )),
            })}
            {field('title', 'Title *', { required: true })}
            {field('description', 'Description', {
              multiline: true,
              rows: 4,
            })}
            {numberField('display_order', 'Display Order')}
          </>
        );

      case 'faq':
        return (
          <>
            {field('question', 'Question *', { required: true })}
            {field('answer', 'Answer *', {
              required: true,
              multiline: true,
              rows: 4,
            })}
            {numberField('display_order', 'Display Order')}
          </>
        );

      case 'media':
        return (
          <>
            {field('media_type', 'Media Type', {
              select: true,
              children: [
                <MenuItem key="IMAGE" value="IMAGE">Image</MenuItem>,
                <MenuItem key="VIDEO" value="VIDEO">Video</MenuItem>,
              ],
            })}
            {field('media_url', 'Media URL *', { required: true })}
            {field('thumbnail_url', 'Thumbnail URL')}
            {field('caption', 'Caption')}
            {numberField('display_order', 'Display Order')}
          </>
        );

      case 'related':
        return (
          <>
            {field('related_service_id', 'Related Service *', {
              select: true,
              required: true,
              disabled: relatedOptionsLoading,
              helperText: relatedOptionsLoading
                ? 'Loading available services...'
                : activeServices.length === 0
                  ? 'No other active services are available in this zone.'
                  : 'Select a service to recommend alongside this service.',
              children: activeServices.map((item) => (
                <MenuItem key={item.id} value={String(item.id)}>
                  {item.title} · {item.category || 'Uncategorised'} (ID: {item.id})
                </MenuItem>
              )),
            })}
            {numberField('display_order', 'Display Order')}
          </>
        );

      default:
        return null;
    }
  };

  const renderHeader = (title, onAdd) => (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      justifyContent="space-between"
      spacing={1.5}
      sx={{ mb: 2 }}
    >
      <Typography variant="subtitle1" fontWeight={750}>
        {title}
      </Typography>

      <Button
        variant="contained"
        size="small"
        startIcon={<AddIcon />}
        onClick={onAdd}
        sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
      >
        Add New
      </Button>
    </Stack>
  );

  const renderStatus = (item) => (
    <Chip
      size="small"
      label={item.is_active === false ? 'INACTIVE' : 'ACTIVE'}
      color={item.is_active === false ? 'default' : 'success'}
      variant="outlined"
    />
  );

  const renderSection = () => {
    switch (activeSection) {
      case 0:
        return (
          <>
            {renderHeader('Packages & Variants', () =>
              startAdd('group')
            )}

            {optionGroups.length === 0 ? (
              <SectionEmpty>
                No packages or variants configured. Use Add New to create your first option group.
              </SectionEmpty>
            ) : (
              <Stack spacing={2}>
                {optionGroups.map((group) => (
                  <Accordion key={group.id} defaultExpanded>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        width="100%"
                        pr={1}
                        spacing={1}
                      >
                        <Box>
                          <Typography fontWeight={700}>
                            {group.group_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
  {group.pricing_mode === 'BASE_PRICE'
    ? 'Package price'
    : group.pricing_mode === 'ADJUSTMENT'
      ? 'Additional price'
      : 'No price change'}
  {' · '}
  {group.selection_type === 'SINGLE'
    ? 'Choose one'
    : 'Choose multiple'}
  {' · '}
  {group.is_required ? 'Required' : 'Optional'}
</Typography>
                        </Box>

                        {renderStatus(group)}
                      </Stack>
                    </AccordionSummary>

                    <AccordionDetails>
                      <Stack spacing={1.5}>
                        <Stack direction="row" justifyContent="flex-end">
                          <ActionButtons
                            onEdit={() => startEdit('group', group)}
                            onDelete={() =>
                              deleteRecord('group', group.id)
                            }
                          />
                        </Stack>

                        {(group.options || []).map((option) => (
                          <Box
                            key={option.id}
                            sx={{
                              border: '1px solid',
                              borderColor: 'divider',
                              borderRadius: 2,
                              p: 1.5,
                              opacity: option.is_active === false ? 0.6 : 1,
                            }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={1}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Typography fontWeight={650}>
                                  {option.option_name}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  ₹{Number(option.price_value || 0).toFixed(2)}
                                  {' · '}
                                  {option.duration_adjustment_mins || 0} mins adjustment
                                </Typography>
                                {renderStatus(option)}
                              </Box>

                              <ActionButtons
                                onEdit={() =>
                                  startEdit('option', option, {
                                    groupId: group.id,
                                  })
                                }
                                onDelete={() =>
                                  deleteRecord('option', option.id)
                                }
                              />
                            </Stack>
                          </Box>
                        ))}

                        <Button
                          size="small"
                          startIcon={<AddIcon />}
                          onClick={() =>
                            startAdd('option', { groupId: group.id })
                          }
                        >
                          Add Option to {group.group_name}
                        </Button>
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                ))}
              </Stack>
            )}
          </>
        );

      case 1:
        return (
          <>
            {renderHeader('Add-ons', () => startAdd('addon'))}
            {addons.length === 0 ? (
              <SectionEmpty>No add-ons configured. Add your first add-on.</SectionEmpty>
            ) : (
              <Stack spacing={1.5}>
                {addons.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 2,
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Box>
                        <Typography fontWeight={700}>{item.addon_name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {item.description}
                        </Typography>
                        <Typography variant="caption">
                          ₹{Number(item.price || 0).toFixed(2)}
                          {' · '}
                          {item.pricing_type}
                          {' · '}
                          Max quantity: {item.max_quantity}
                        </Typography>
                        <Box mt={0.5}>{renderStatus(item)}</Box>
                      </Box>
                      <ActionButtons
                        onEdit={() => startEdit('addon', item)}
                        onDelete={() => deleteRecord('addon', item.id)}
                      />
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </>
        );

      case 2: {
        // One consolidated tab for all service information categories.
        // The section_type values match the service_information table.
        const filtered = [...information].sort(
          (a, b) =>
            Number(a.display_order || 0) - Number(b.display_order || 0)
        );

        return (
          <>
            {renderHeader('Service Information', () =>
              startAdd('information', {
                initialValues: {
                  section_type: 'INCLUSION',
                },
              })
            )}

            {filtered.length === 0 ? (
              <SectionEmpty>
                No service information configured. Add inclusions, exclusions,
                responsibilities, guarantees, policies or preparation instructions.
              </SectionEmpty>
            ) : (
              <Stack spacing={1.5}>
                {filtered.map((item) => (
                  <Box
                    key={item.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 2,
                      opacity: item.is_active === false ? 0.65 : 1,
                    }}
                  >
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ xs: 'stretch', sm: 'flex-start' }}
                      spacing={1.5}
                    >
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography fontWeight={700}>
                          {item.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {INFORMATION_LABELS[item.section_type] ||
                            String(item.section_type || '').replaceAll('_', ' ')}
                        </Typography>
                        {item.description && (
                          <Typography
                            variant="body2"
                            sx={{ mt: 0.75, whiteSpace: 'pre-wrap' }}
                          >
                            {item.description}
                          </Typography>
                        )}
                        <Box mt={1}>{renderStatus(item)}</Box>
                      </Box>
                      <ActionButtons
                        onEdit={() => startEdit('information', item)}
                        onDelete={() =>
                          deleteRecord('information', item.id)
                        }
                      />
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </>
        );
      }

      case 3:
        return (
          <>
            {renderHeader('Frequently Asked Questions', () =>
              startAdd('faq')
            )}

            {faqs.length === 0 ? (
              <SectionEmpty>No FAQs configured. Add your first question.</SectionEmpty>
            ) : (
              <Stack spacing={1}>
                {faqs.map((faq) => (
                  <Accordion key={faq.id}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Typography fontWeight={650}>{faq.question}</Typography>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Typography variant="body2">{faq.answer}</Typography>
                        <ActionButtons
                          onEdit={() => startEdit('faq', faq)}
                          onDelete={() => deleteRecord('faq', faq.id)}
                        />
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                ))}
              </Stack>
            )}
          </>
        );

      case 4:
        return (
          <>
            {renderHeader('Gallery', () => startAdd('media'))}

            {gallery.length === 0 ? (
              <SectionEmpty>No photos or videos configured. Add your first media item.</SectionEmpty>
            ) : (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'repeat(2,minmax(0,1fr))',
                    sm: 'repeat(3,minmax(0,1fr))',
                    md: 'repeat(4,minmax(0,1fr))',
                  },
                  gap: 2,
                }}
              >
                {gallery.map((media) => (
                  <Box
                    key={media.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      overflow: 'hidden',
                    }}
                  >
                    {media.media_type === 'IMAGE' ? (
                      <Box
                        component="img"
                        src={media.media_url}
                        alt={media.caption || 'Service image'}
                        sx={{
                          width: '100%',
                          height: 130,
                          objectFit: 'cover',
                        }}
                      />
                    ) : (
                      <Box
                        component="video"
                        src={media.media_url}
                        controls
                        sx={{
                          width: '100%',
                          height: 130,
                        }}
                      />
                    )}

                    <Stack p={1} spacing={0.5}>
                      <Typography variant="caption">
                        {media.caption || media.media_type}
                      </Typography>
                      {renderStatus(media)}
                      <Stack direction="row" justifyContent="flex-end">
                        <ActionButtons
                          onEdit={() => startEdit('media', media)}
                          onDelete={() => deleteRecord('media', media.id)}
                        />
                      </Stack>
                    </Stack>
                  </Box>
                ))}
              </Box>
            )}
          </>
        );

      case 5:
        return (
          <>
            {renderHeader('Related Services', () => startAdd('related'))}

            {related.length === 0 ? (
              <SectionEmpty>No related services configured. Add a related service.</SectionEmpty>
            ) : (
              <Stack spacing={1.5}>
                {related.map((item) => (
                  <Box
                    key={item.related_service_id || item.id}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 2,
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" spacing={1}>
                      <Box>
                        <Typography fontWeight={700}>{item.title}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {item.category}
                        </Typography>
                        <Typography variant="caption">
                          Service ID: {item.related_service_id}
                        </Typography>
                        {item.related_service_is_active === false && (
                          <Chip
                            size="small"
                            label="Related service inactive"
                            sx={{ ml: 1 }}
                          />
                        )}
                      </Box>

                      <ActionButtons
                        onEdit={() =>
                          setNotice('To change a related service, disable it and add the replacement.')
                        }
                        onDelete={() =>
                          deleteRecord('related', item.id, {
                            relatedServiceId: item.related_service_id,
                          })
                        }
                      />
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </>
        );

      default:
        return null;
    }
  };
console.log('ADMIN CONFIG SERVICE ID:', service?.id);
console.log('ADMIN SERVICE ID:', service?.id);
console.log('ADMIN SERVICE:', service);
  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        fullWidth
        maxWidth="lg"
        fullScreen
        PaperProps={{
          sx: {
            borderRadius: { xs: 0, sm: 2 },
            maxHeight: { sm: '94vh' },
            m: { sm: 2 },
          },
        }}
      >
        <DialogTitle sx={{ p: 2 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <SettingsOutlinedIcon color="primary" />

            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography fontWeight={800}>
                Service Configuration
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {service?.title}
              </Typography>
            </Box>

            <IconButton onClick={onClose} aria-label="Close">
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>

        <Divider />

        <DialogContent sx={{ p: { xs: 1.5, sm: 3 } }}>
          {loading ? (
            <Box display="flex" justifyContent="center" py={8}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {error && (
                <Alert
                  severity="error"
                  sx={{ mb: 2 }}
                  onClose={() => setError('')}
                >
                  {error}
                </Alert>
              )}

              {notice && (
                <Alert
                  severity="success"
                  sx={{ mb: 2 }}
                  onClose={() => setNotice('')}
                >
                  {notice}
                </Alert>
              )}

              {data && (
                <>
                  <Stack direction="row" spacing={1} flexWrap="wrap" mb={2}>
                    <Chip label={data.category} size="small" />
                    <Chip
                      label={`₹${Number(data.base_price || 0).toFixed(2)}`}
                      size="small"
                      color="primary"
                    />
                    <Chip
                      label={`${data.duration_mins} mins`}
                      size="small"
                    />
                    <Chip
                      label={data.is_active === false ? 'INACTIVE SERVICE' : 'ACTIVE SERVICE'}
                      size="small"
                      color={data.is_active === false ? 'default' : 'success'}
                    />
                  </Stack>

                  <Typography variant="body2" color="text.secondary" mb={2}>
                    {data.description}
                  </Typography>

                  <Tabs
                    value={activeSection}
                    onChange={(_, value) => setActiveSection(value)}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{
                      borderBottom: 1,
                      borderColor: 'divider',
                      mb: 2,
                      '& .MuiTab-root': {
                        textTransform: 'none',
                        fontWeight: 650,
                        minWidth: 'auto',
                      },
                    }}
                  >
                    {SECTIONS.map((section) => (
                      <Tab key={section} label={section} />
                    ))}
                  </Tabs>

                  <Box sx={{ py: 1 }}>
                    {renderSection()}
                  </Box>
                </>
              )}
            </>
          )}
        </DialogContent>

        <Divider />

        <DialogActions sx={{ p: 1.5 }}>
          <Button onClick={loadDetails} disabled={loading || saving}>
            Refresh
          </Button>
          <Button onClick={onClose} variant="outlined">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(editor)}
        onClose={closeEditor}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{editorTitle()}</DialogTitle>

        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {renderEditorFields()}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button
            onClick={closeEditor}
            color="inherit"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={saveRecord}
            disabled={
              saving ||
              (editor?.type === 'related' &&
                (relatedOptionsLoading || activeServices.length === 0))
            }
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
