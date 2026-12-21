import React, { useEffect, useMemo, useState } from 'react';

import axios from 'axios';

import {
  Dialog, DialogTitle, DialogContent, DialogActions, Box, Typography,
  Button, IconButton, Chip, Divider, Stack, Card, Accordion,
  AccordionSummary, AccordionDetails, Checkbox, Radio, FormControlLabel,
  useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';

const COLORS = {
  primary: '#4338CA', primaryDark: '#3730A3', soft: '#F5F3FF',
  background: '#F8FAFC', border: '#E7E3F2', text: '#17172F',
  muted: '#64748B', green: '#0D9488',
};

const items = (value) => Array.isArray(value) ? value : [];
const money = (value) => Number(value || 0).toLocaleString('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
});
const idOf = (item) => String(item?.id ?? '');
const active = (item) => item?.is_active !== false;
const textOf = (item) => typeof item === 'string'
  ? item
  : item?.title || item?.name || item?.description || '';

export default function ServiceDetailsDialog({
  open,
  service: initialService,
  onClose,
  onBook,
}) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [loadedService, setLoadedService] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  // Fetch the complete customer-facing configuration whenever the dialog opens
  // for a service. The supplied service remains a fallback for basic details.
  useEffect(() => {
    if (!open || !initialService?.id) return undefined;

    const controller = new AbortController();

    const fetchServiceDetails = async () => {
      setDetailsLoading(true);
      setDetailsError('');
      setLoadedService(null);

      try {
        const apiBase = (
          import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
        ).replace(/\/+$/, '');

        const token = localStorage.getItem('token');

        const response = await axios.get(
          `${apiBase}/services/${initialService.id}/details`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
            withCredentials: true,
            signal: controller.signal,
          }
        );

        const payload = response.data;
        const serviceData =
          payload?.service ||
          payload?.data?.service ||
          payload?.data;

        if (!serviceData || String(serviceData.id) !== String(initialService.id)) {
          throw new Error('The server returned invalid service details.');
        }

        setLoadedService(serviceData);
      } catch (error) {
        if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
          return;
        }

        console.error(
          'Unable to fetch service details:',
          error.response?.data || error.message
        );

        setDetailsError(
          error.response?.data?.message ||
          error.message ||
          'Unable to load complete service details.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setDetailsLoading(false);
        }
      }
    };

    fetchServiceDetails();

    return () => controller.abort();
  }, [open, initialService?.id]);

  const service =
    loadedService && String(loadedService.id) === String(initialService?.id)
      ? loadedService
      : initialService;

  // The details API returns option_groups, not plans. Each group contains options.
  const optionGroups = useMemo(
    () => items(service?.option_groups).filter(active).map((group) => ({
      ...group,
      options: items(group.options).filter(active),
    })),
    [service]
  );
  const addons = useMemo(() => items(service?.addons).filter(active), [service]);
  const information = useMemo(() => items(service?.information).filter(active), [service]);
  const faqs = useMemo(() => items(service?.faqs).filter(active), [service]);
  const gallery = useMemo(() => items(service?.gallery).filter(active), [service]);
  const relatedServices = useMemo(
    () => items(service?.related_services).filter((entry) =>
      active(entry) && entry.related_service_is_active !== false
    ), [service]
  );

  const [selectedOptions, setSelectedOptions] = useState({});
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [selectionError, setSelectionError] = useState('');

  

  useEffect(() => {
    if (!open) return;
    const initial = {};
    optionGroups.forEach((group) => {
      const first = group.is_required && Number(group.min_selections || 0) > 0
        ? group.options.slice(0, Number(group.min_selections || 1)).map(idOf)
        : [];
      initial[idOf(group)] = group.selection_type === 'SINGLE' ? first.slice(0, 1) : first;
    });
    setSelectedOptions(initial);
    setSelectedAddons([]);
    setQuantity(1);
    setSelectionError('');
  }, [open, service?.id, optionGroups]);

  if (!service) return null;

  const getGroupSelections = (group) => items(selectedOptions[idOf(group)]);

  const toggleOption = (group, option) => {
    const groupId = idOf(group);
    const optionId = idOf(option);
    setSelectionError('');
    setSelectedOptions((previous) => {
      const current = items(previous[groupId]);
      if (group.selection_type === 'SINGLE') {
        return { ...previous, [groupId]: current.includes(optionId) ? [] : [optionId] };
      }
      const exists = current.includes(optionId);
      if (!exists && current.length >= Number(group.max_selections || 1)) return previous;
      return {
        ...previous,
        [groupId]: exists ? current.filter((id) => id !== optionId) : [...current, optionId],
      };
    });
  };

  const toggleAddon = (addon) => {
    const addonId = idOf(addon);
    setSelectedAddons((previous) => previous.includes(addonId)
      ? previous.filter((id) => id !== addonId)
      : [...previous, addonId]);
  };

  const selectedOptionRows = optionGroups.flatMap((group) =>
    group.options.filter((option) => getGroupSelections(group).includes(idOf(option)))
      .map((option) => ({ group, option }))
  );

  // BASE_PRICE replaces the service base price. ADJUSTMENT adds to it.
  // A service should normally have no more than one BASE_PRICE group.
  const basePriceGroup = optionGroups.find((group) => group.pricing_mode === 'BASE_PRICE');
  const selectedBaseOption = basePriceGroup?.options.find((option) =>
    getGroupSelections(basePriceGroup).includes(idOf(option))
  );
  const packagePrice = Number(
    selectedBaseOption?.price_value ?? service.base_price ?? 0
  );
  const optionAdjustments = selectedOptionRows.reduce((sum, { group, option }) => {
    if (group.pricing_mode !== 'ADJUSTMENT') return sum;
    return sum + Number(option.price_value || 0);
  }, 0);
  const selectedAddonRows = addons.filter((addon) => selectedAddons.includes(idOf(addon)));
  const addonPerUnit = selectedAddonRows.reduce((sum, addon) =>
    sum + (addon.pricing_type === 'PER_UNIT' ? Number(addon.price || 0) : 0), 0
  );
  const addonFixed = selectedAddonRows.reduce((sum, addon) =>
    sum + (addon.pricing_type === 'FIXED' ? Number(addon.price || 0) : 0), 0
  );
  const addonTotalPerUnit = addonPerUnit;
  const unitPrice = packagePrice + optionAdjustments + addonPerUnit;
  const totalPrice = unitPrice * quantity + addonFixed;
  const durationAdjustment = selectedOptionRows.reduce(
    (sum, { option }) => sum + Number(option.duration_adjustment_mins || 0), 0
  );
  const estimatedDuration = Math.max(0, Number(service.duration_mins || 0) + durationAdjustment);

  
  const validateSelections = () => {
    for (const group of optionGroups) {
      const count = getGroupSelections(group).length;
      const min = Number(group.min_selections || 0);
      const max = Number(group.max_selections || (group.selection_type === 'SINGLE' ? 1 : 999));
      if ((group.is_required && count < Math.max(1, min)) || count < min) {
        return `Please select at least ${Math.max(1, min)} option(s) in ${group.group_name}.`;
      }
      if (count > max) return `You can select at most ${max} option(s) in ${group.group_name}.`;
    }
    return '';
  };

  const handleBook = () => {
    const error = validateSelections();
    if (error) { setSelectionError(error); return; }
    const baseGroupSelected = selectedBaseOption;
    onBook?.({
      ...service,
      bookingOptions: {
        optionGroupSelections: optionGroups.map((group) => ({
          groupId: group.id,
          groupName: group.group_name,
          selectionType: group.selection_type,
          pricingMode: group.pricing_mode,
          optionIds: getGroupSelections(group),
          options: group.options.filter((option) => getGroupSelections(group).includes(idOf(option))),
        })),
        selectedOptionIds: selectedOptionRows.map(({ option }) => option.id),
        selectedOptions: selectedOptionRows.map(({ group, option }) => ({
          groupId: group.id, groupName: group.group_name,
          optionId: option.id, optionName: option.option_name,
          priceValue: Number(option.price_value || 0),
        })),
        basePriceOptionId: baseGroupSelected ? baseGroupSelected.id : null,
        addonIds: selectedAddons,
        selectedAddons: selectedAddonRows.map((addon) => ({
          addonId: idOf(addon),
          addonName: addon.addon_name || addon.name || 'Additional service',
          description: addon.description || '',
          price: Number(addon.price || 0),
          pricingType: addon.pricing_type || 'FIXED',
        })),
        quantity,
        pricing: {
          serviceBasePrice: Number(service.base_price || 0),
          packagePrice,
          optionAdjustments,
          addonTotalPerUnit,
          addonFixed,
          unitPrice,
          totalPrice,
          estimatedDuration,
        },
        unitPrice,
        totalPrice,
      },
    });
    onClose?.();
  };


const renderList = (rows, color = COLORS.green) => {
  if (!rows?.length) return null;

  return (
    <Stack spacing={1.2} sx={{ mt: 1 }}>
      {rows.map((row, index) => {
        const heading =
          typeof row === 'string'
            ? row
            : row?.title || row?.name || row?.label || '';

        const description =
          typeof row === 'string'
            ? ''
            : row?.description || '';

        if (!heading) return null;

        return (
          <Box
            key={row?.id ?? index}
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1,
            }}
          >
            <CheckCircleRoundedIcon
              sx={{
                fontSize: 16,
                color,
                mt: 0.25,
                flexShrink: 0,
              }}
            />

            <Box sx={{ minWidth: 0 }}>
              {/* Bold heading */}
              <Typography
                sx={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: COLORS.text,
                  lineHeight: 1.4,
                }}
              >
                {heading}
              </Typography>

              {/* Small description */}
              {description && (
                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 400,
                    color: COLORS.muted,
                    lineHeight: 1.4,
                    mt: 0.2,
                  }}
                >
                  {description}
                </Typography>
              )}
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
};


 const sectionTitle = (title, subtitle) => (
  <Box sx={{ mb: 2 }}>
    <Typography
      variant="subtitle1"
      sx={{
        fontWeight: 700,
        fontSize: 15,
        color: COLORS.text,
      }}
    >
      {title}
    </Typography>

    <Typography
      sx={{
        fontSize: 10,
        fontWeight: 400,
        color: 'text.secondary',
        mt: 0.25,
      }}
    >
      {subtitle}
    </Typography>
  </Box>
);

  const infoFor = (type) => information.filter((row) => row.section_type === type);
  const mediaUrl = (media) => typeof media === 'string' ? media : media?.media_url || media?.url;
  const mediaType = (media) => String(media?.media_type || media?.type || '').toUpperCase();

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile} scroll="paper"
      sx={{ '& .MuiDialog-paper': { borderRadius: { xs: 0, sm: 3.5 }, m: { xs: 0, sm: 2 }, width: { xs: '100%', sm: 'calc(100% - 64px)' }, maxHeight: { xs: '100%', sm: '92vh' }, overflow: 'hidden', bgcolor: '#fff', display: 'flex', flexDirection: 'column' } }}>
      <DialogTitle sx={{ px: { xs: 2, sm: 3 }, py: 1.7, bgcolor: '#1D2731', color: '#fff', flexShrink: 0 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.3 }}>
  <Typography
    component="h2"
    sx={{
      fontSize: 16,
      fontWeight: 700,
      color: '#FFFFFF',
      lineHeight: 1.3,
    }}
  >
    Service Details
  </Typography>

  <Typography
    component="p"
    sx={{
      fontSize: 10,
      fontWeight: 400,
      color: '#CBD5E1',
      lineHeight: 1.4,
    }}
  >
    Explore before you book
  </Typography>
</Box>
          <IconButton onClick={onClose} sx={{ color: '#fff' }}><CloseRoundedIcon /></IconButton>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ p: 0, bgcolor: COLORS.background, flex: 1 }}>
        <Box sx={{ maxWidth: 850, mx: 'auto', p: { xs: 2, sm: 3 } }}>
          {detailsLoading && (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography fontWeight={700} color={COLORS.text}>
                Loading service details...
              </Typography>
              <Typography fontSize={12} color={COLORS.muted} mt={0.5}>
                Please wait while we load packages, options and other information.
              </Typography>
            </Box>
          )}

          {detailsError && !detailsLoading && (
            <Box sx={{ p: 1.5, mb: 2, bgcolor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 2 }}>
              <Typography color="error" fontSize={12}>
                Could not load the latest service configuration: {detailsError}
              </Typography>
            </Box>
          )}

          {!detailsLoading && <>
          {gallery.length > 0 && <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', mb: 2.5, pb: 0.5 }}>
            {gallery.map((media, index) => {
              const url = mediaUrl(media);
              if (!url) return null;
              return mediaType(media) === 'VIDEO'
                ? <Box key={media.id || index} component="video" src={url} controls sx={{ width: '100%', minWidth: { xs: '100%', sm: 250 }, maxWidth: 450, height: { xs: 185, sm: 220 }, borderRadius: 2.5, objectFit: 'cover', bgcolor: '#111827' }} />
                : <Box key={media.id || index} component="img" src={url} alt={media.caption || service.title} loading="lazy" sx={{ width: '100%', minWidth: { xs: '100%', sm: 250 }, maxWidth: 450, height: { xs: 185, sm: 220 }, borderRadius: 2.5, objectFit: 'cover', bgcolor: '#E2E8F0' }} />;
            })}
          </Box>}

          <Card elevation={0} sx={{ p: { xs: 1.8, sm: 2.5 }, borderRadius: 2.5, border: `1px solid ${COLORS.border}`, mb: 2.5 }}>
            <Typography fontSize={{ xs: 19, sm: 24 }} fontWeight={900} color={COLORS.text} sx={{ lineHeight: 1.3 }}>{service.title}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8, flexWrap: 'wrap', mt: 1.3 }}>
              <Chip label={service.category || 'Service'} size="small" sx={{ bgcolor: COLORS.soft, color: COLORS.primary, fontWeight: 700 }} />
              {estimatedDuration > 0 && <Chip icon={<AccessTimeRoundedIcon />} label={`${estimatedDuration} min`} size="small" variant="outlined" />}
              {service.is_verified && <Chip icon={<VerifiedRoundedIcon />} label="Verified" size="small" color="success" />}
            </Box>
            <Typography sx={{ mt: 1.5, fontSize: 13, lineHeight: 1.8, color: COLORS.muted }}>{service.long_description || service.description || 'Service information will be updated soon.'}</Typography>
          </Card>

          <Card elevation={0} sx={{ p: { xs: 1.8, sm: 2.5 }, borderRadius: 2.5, border: `1px solid ${COLORS.border}`, mb: 2.5 }}>
            {sectionTitle('Choose Your Options', 'Select the required package variants and service options.')}
            {optionGroups.length ? <Stack spacing={2}>
              {optionGroups.map((group) => {
                const chosen = getGroupSelections(group);
                const min = Number(group.min_selections || 0);
                const max = Number(group.max_selections || (group.selection_type === 'SINGLE' ? 1 : 99));
                return <Box key={group.id} sx={{ p: 1.7, border: `1px solid ${COLORS.border}`, borderRadius: 2, bgcolor: '#fff' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
                    <Box><Typography fontWeight={800} color={COLORS.text}>{group.group_name}</Typography>
                      {group.description && <Typography fontSize={11} color={COLORS.muted} mt={0.4}>{group.description}</Typography>}
                    </Box>
                    <Chip size="small" label={group.selection_type === 'SINGLE' ? 'Choose one' : `Choose up to ${max}`} />
                  </Box>
                  <Stack spacing={0.5} mt={1}>
                    {group.options.map((option) => {
                      const checked = chosen.includes(idOf(option));
                      const label = <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, width: '100%', alignItems: 'center' }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: COLORS.text,
                              lineHeight: 1.4,
                            }}
                          >
                            {option.option_name}
                          </Typography>

                          {option.description && (
                            <Typography
                              sx={{
                                fontSize: 10,
                                fontWeight: 400,
                                color: COLORS.muted,
                                lineHeight: 1.3,
                                mt: 0.2,
                              }}
                            >
                              {option.description}
                            </Typography>
                          )}
                        </Box>
                        <Typography fontSize={12} fontWeight={800} color={COLORS.primary} whiteSpace="nowrap">
                          {group.pricing_mode === 'NONE' ? 'Included' : group.pricing_mode === 'BASE_PRICE' ? money(option.price_value) : `${Number(option.price_value) >= 0 ? '+' : ''}${money(option.price_value)}`}
                        </Typography>
                      </Box>;
                      return <FormControlLabel key={option.id} sx={{ m: 0, py: 0.4, alignItems: 'center', '& .MuiFormControlLabel-label': { flex: 1, width: '100%' } }}
                        control={group.selection_type === 'SINGLE'
                          ? <Radio size="small" checked={checked} onChange={() => toggleOption(group, option)} />
                          : <Checkbox size="small" checked={checked} onChange={() => toggleOption(group, option)} />}
                        label={label} />;
                    })}
                  </Stack>
                  
                </Box>;
              })}
            </Stack> : <Box sx={{ p: 2, bgcolor: COLORS.soft, borderRadius: 2 }}><Typography fontWeight={800}>Standard Service</Typography><Typography fontSize={21} fontWeight={900} color={COLORS.primary} mt={0.5}>{money(service.base_price)}</Typography><Typography fontSize={11} color={COLORS.muted}>No additional options have been configured.</Typography></Box>}
          </Card>

              {addons.length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>
            {sectionTitle('Add-on', 'Add optional services to your booking.')}
            {addons.map((addon) => <Box key={addon.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${COLORS.border}`, py: 1, gap: 1 }}>
              <FormControlLabel sx={{ flex: 1, mr: 0 }} control={<Checkbox size="small" checked={selectedAddons.includes(idOf(addon))} onChange={() => toggleAddon(addon)} />}
                label={<Box><Typography fontSize={12} fontWeight={750}>{addon.addon_name || addon.name}</Typography>{addon.description && <Typography fontSize={10} color={COLORS.muted}>{addon.description}</Typography>}</Box>} />
              <Typography fontWeight={800} fontSize={12} color={COLORS.primary} sx={{ whiteSpace: 'nowrap' }}>+{money(addon.price)}{addon.pricing_type === 'PER_UNIT' ? ' / unit' : ''}</Typography>
            </Box>)}
          </Card>}

          {infoFor('INCLUSION').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle("What's Included")}{renderList(infoFor('INCLUSION'))}</Card>}
          {infoFor('EXCLUSION').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Not Included')}{renderList(infoFor('EXCLUSION'), '#d91f06ff')}</Card>}
          {infoFor('CUSTOMER_RESPONSIBILITY').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Your Responsibilities')}{renderList(infoFor('CUSTOMER_RESPONSIBILITY'), '#5a025aff')}</Card>}
          {infoFor('PROVIDER_RESPONSIBILITY').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Provider Responsibilities')}{renderList(infoFor('PROVIDER_RESPONSIBILITY'))}</Card>}
          {infoFor('GUARANTEE').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: '1px solid #A7F3D0', bgcolor: '#ECFDF5' }}><Stack direction="row" spacing={1.2}><ShieldRoundedIcon sx={{ color: '#047857', fontSize: 27 }} /><Box>{sectionTitle('Service Guarantee')}{renderList(infoFor('GUARANTEE'), '#047857')}</Box></Stack></Card>}
          {infoFor('WARRANTY').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Warranty')}{renderList(infoFor('WARRANTY'))}</Card>}
          {infoFor('CANCELLATION_POLICY').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Cancellation Policy')}{renderList(infoFor('CANCELLATION_POLICY'))}</Card>}
          {infoFor('PREPARATION').length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>{sectionTitle('Preparation Instructions')}{renderList(infoFor('PREPARATION'))}</Card>}

          

          <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Box><Typography fontWeight={850}>Service Quantity</Typography>{/*<Typography fontSize={11} color={COLORS.muted}>Number of service units</Typography>*/}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <IconButton size="small" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))} sx={{ border: `1px solid ${COLORS.border}` }}><RemoveRoundedIcon /></IconButton>
                <Typography fontWeight={850}>{quantity}</Typography>
                <IconButton size="small" disabled={quantity >= 20} onClick={() => setQuantity((q) => Math.min(20, q + 1))} sx={{ border: `1px solid ${COLORS.border}`, color: COLORS.primary }}><AddRoundedIcon /></IconButton>
              </Box>
            </Box>
          </Card>

          {faqs.length > 0 && <Card elevation={0} sx={{ p: { xs: 1.5, sm: 2.5 }, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>
            {sectionTitle('FAQ', 'Frequently Asked Questions' )}
            {faqs.map((faq, index) => <Accordion key={faq.id || index} disableGutters elevation={0} sx={{ '&:before': { display: 'none' }, borderBottom: `1px solid ${COLORS.border}` }}>
              <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0 }}><Typography fontSize={12} fontWeight={750}>{faq.question}</Typography></AccordionSummary>
              <AccordionDetails sx={{ px: 0 }}><Typography fontSize={12} color={COLORS.muted} lineHeight={1.7}>{faq.answer}</Typography></AccordionDetails>
            </Accordion>)}
          </Card>}

          {relatedServices.length > 0 && <Card elevation={0} sx={{ p: 2.5, mb: 2.5, borderRadius: 2.5, border: `1px solid ${COLORS.border}` }}>
            {sectionTitle('Related Services', 'You may also be interested in these services.')}
            <Stack spacing={1}>{relatedServices.map((entry, index) => {
              const related = entry.related_service || entry;
              return <Box key={entry.id || related.id || index} sx={{ p: 1.2, border: `1px solid ${COLORS.border}`, borderRadius: 2 }}>
                <Typography fontWeight={750} fontSize={13}>{related.title || related.name || 'Related service'}</Typography>
                {related.description && <Typography fontSize={11} color={COLORS.muted}>{related.description}</Typography>}
                {related.base_price != null && <Typography fontSize={12} fontWeight={800} color={COLORS.primary} mt={0.5}>{money(related.base_price)}</Typography>}
              </Box>;
            })}</Stack>
          </Card>}

          <Card elevation={0} sx={{ p: 2.5, mb: 1, borderRadius: 2.5, border: `1px solid ${COLORS.border}`, bgcolor: '#fff' }}>
            {sectionTitle('Price Summary')}
            <Stack spacing={1}>
              <PriceRow label="Package / service price" value={packagePrice} />
              {optionAdjustments !== 0 && <PriceRow label="Option adjustments" value={optionAdjustments} />}
              <PriceRow label="Add-ons per unit" value={addonTotalPerUnit} />
              {addonFixed > 0 && <PriceRow label="One-time add-ons" value={addonFixed} />}
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography fontSize={12} color={COLORS.muted}>Quantity</Typography><Typography fontSize={12} fontWeight={700}>× {quantity}</Typography></Box>
            </Stack>
            <Divider sx={{ my: 1.5 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><Typography fontWeight={850}>Total (Inclusive GST)</Typography><Typography fontWeight={900} fontSize={22} color={COLORS.primary}>{money(totalPrice)}</Typography></Box>
            {/*}<Typography fontSize={10} color={COLORS.muted} mt={1}>Final charges, applicable taxes and other fees will be confirmed at checkout.</Typography>*/}
          </Card>
          {selectionError && <Typography role="alert" color="error" fontSize={12} sx={{ mt: 1 }}>{selectionError}</Typography>}
          </>}
        </Box>
      </DialogContent>

      {!detailsLoading && <DialogActions sx={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: { xs: 2, sm: 3 }, py: 1.5, gap: 1.5, bgcolor: '#fff', borderTop: `1px solid ${COLORS.border}`, boxShadow: '0 -4px 16px rgba(15,23,42,0.06)', pb: { xs: 'calc(env(safe-area-inset-bottom, 0px) + 12px)', sm: 1.5 } }}>
        <Box sx={{ minWidth: 0 }}><Typography fontSize={10} color={COLORS.muted}>Total {money(totalPrice)}</Typography>{/*<Typography fontWeight={900} fontSize={{ xs: 17, sm: 21 }} color={COLORS.primary} sx={{ whiteSpace: 'nowrap' }}>{money(totalPrice)}</Typography>*/}</Box>
        <Button variant="contained" onClick={handleBook} sx={{ minHeight: 46, flex: 1, maxWidth: 340, borderRadius: 2, bgcolor: COLORS.primary, fontWeight: 850, fontSize: 12, textTransform: 'none', boxShadow: 'none', '&:hover': { bgcolor: COLORS.primaryDark, boxShadow: 'none' } }}>Continue to Booking</Button>
      </DialogActions>}
    </Dialog>
  );
}

function PriceRow({ label, value }) {
  return <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
    <Typography fontSize={12} color={COLORS.muted}>{label}</Typography>
    <Typography fontSize={12} fontWeight={700}>{money(value)}</Typography>
  </Box>;
}
