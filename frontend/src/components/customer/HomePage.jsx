import React, { useEffect, useMemo, useState } from 'react';
import {
  Container,
  Typography,
  Box,
  Grid,
  Alert,
  Button,
  Tabs,
  Tab,
  Skeleton,
  Paper,
  Stack,
  TextField,
  InputAdornment,
  IconButton,
} from '@mui/material';
import EditLocationAltIcon from '@mui/icons-material/EditLocationAlt';
import SearchIcon from '@mui/icons-material/Search';
import ClearIcon from '@mui/icons-material/Clear';
import { useLocation } from '../../context/LocationContext';
import ServiceCard from './ServiceCard';
import CheckoutDrawer from './CheckoutDrawer';

const COLORS = {
  primary: '#4338CA',
  primaryDark: '#3730A3',
  purple: '#8B5CF6',
  soft: '#F5F3FF',
  border: '#E7E3F2',
  text: '#17172F',
  muted: '#64748B',
};

const matchesServiceSection = (service, section) => {
  if (section === 'HOME') return true;

  const searchText = `
    ${service.category || ''}
    ${service.title || ''}
    ${service.description || ''}
  `.toLowerCase();

  const cleaningKeywords =
    /\b(clean|cleaning|housekeeping|bathroom|sofa|deep clean)\b/i;

  const servicingKeywords =
    /\b(pipe|wash|gas|service|install|servicing|repair|electrical|electrician|plumb|ac|air condition|appliance|carpenter)\b/i;

  const salonKeywords =
    /\b(salon|beauty|hair|makeup|groom|spa|facial|barber|skin|pedicure|manicure)\b/i;

  if (section === 'CLEANING') {
    return cleaningKeywords.test(searchText);
  }

  if (section === 'SERVICING') {
    return servicingKeywords.test(searchText);
  }

  if (section === 'SALON') {
    return salonKeywords.test(searchText);
  }

  if (section === 'OTHER') {
    return (
      !cleaningKeywords.test(searchText) &&
      !servicingKeywords.test(searchText) &&
      !salonKeywords.test(searchText)
    );
  }

  return true;
};

export default function HomePage({
  user,
  initialService,
  onClearInitialService,
  onRequireLogin,
  serviceSection = 'HOME',
}) {
  const {
    zone,
    serviceable,
    services,
    availabilityMessage,
    loading,
    error,
    setPickerOpen,
  } = useLocation();

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedService, setSelectedService] = useState(null);

  useEffect(() => {
  setSelectedCategory('ALL');
}, [serviceSection]);


  useEffect(() => {
    const token = localStorage.getItem('token');
    const currentUser =
      user ||
      (() => {
        try {
          return JSON.parse(localStorage.getItem('user'));
        } catch {
          return null;
        }
      })();

    if (currentUser?.role === 'CUSTOMER' && token && initialService) {
      setSelectedService(initialService);
      onClearInitialService?.();
    }
  }, [user, initialService, onClearInitialService]);

  const handleSelectService = (srv) => {
    const token = localStorage.getItem('token');
    const currentUser =
      user ||
      (() => {
        try {
          return JSON.parse(localStorage.getItem('user'));
        } catch {
          return null;
        }
      })();

    if (!currentUser || !token) {
      onRequireLogin?.(srv);
      return;
    }

    setSelectedService(srv);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim().toLowerCase());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setAppliedSearch('');
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['ALL', ...unique];
  }, [services]);

const filteredServices = useMemo(() => {
  const query = searchInput.trim().toLowerCase() || appliedSearch;

  return services.filter((s) => {
    const matchesCategory =
      selectedCategory === 'ALL' ||
      s.category === selectedCategory;

    const matchesSection =
      matchesServiceSection(s, serviceSection);

    if (!matchesCategory || !matchesSection) {
      return false;
    }

    if (!query) return true;

    const haystack = `
      ${s.title || ''}
      ${s.category || ''}
      ${s.description || ''}
    `.toLowerCase();

    return haystack.includes(query);
  });
}, [
  services,
  selectedCategory,
  serviceSection,
  searchInput,
  appliedSearch,
]);

  return (
    <Container
      maxWidth="lg"
      disableGutters
      sx={{
        px: { xs: 1.5, sm: 2.5, md: 3 },
        pt: { xs: 1.5, sm: 3 },
        pb: { xs: 3, sm: 4 },
        minWidth: 0,
      }}
    >
      {/* PAGE INTRO */}
      <Box sx={{ mb: { xs: 1.5, sm: 3 } }}>
        <Typography
          sx={{
            color: COLORS.text,
            fontSize: { xs: 19, sm: 26 },
            fontWeight: 850,
            lineHeight: 1.2,
            letterSpacing: { xs: -0.45, sm: -0.6 },
          }}
        >
          Home Services Near You
        </Typography>
        <Typography
          sx={{
            mt: 0.5,
            color: COLORS.muted,
            fontSize: { xs: 11, sm: 14 },
            lineHeight: 1.5,
            maxWidth: 720,
          }}
        >
          Services are filtered based on your location and partner availability.
        </Typography>
      </Box>

      {error && (
        <Alert
          severity="warning"
          sx={{
            mb: { xs: 1.5, sm: 2.5 },
            py: { xs: 0, sm: 0.5 },
            borderRadius: 2,
            fontSize: { xs: 11, sm: 13 },
            '& .MuiAlert-message': { py: 0.5 },
          }}
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <Grid container spacing={{ xs: 1.2, sm: 3 }}>
          {[1, 2, 3].map((n) => (
            <Grid size={{ xs: 6, sm: 6, md: 4 }} key={n}>
              <Skeleton
                variant="rounded"
                height={220}
                sx={{ borderRadius: { xs: 2, sm: 3 } }}
              />
            </Grid>
          ))}
        </Grid>
      ) : !serviceable ? (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2, sm: 4 },
            textAlign: 'center',
            borderRadius: { xs: 2.5, sm: 3 },
            borderColor: COLORS.border,
            bgcolor: '#FFFFFF',
          }}
        >
          <Box
            sx={{
              width: 42,
              height: 42,
              mx: 'auto',
              mb: 1,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 2,
              bgcolor: COLORS.soft,
              color: COLORS.primary,
            }}
          >
            <EditLocationAltIcon />
          </Box>
          <Typography
            sx={{
              fontSize: { xs: 15, sm: 19 },
              fontWeight: 800,
              color: COLORS.text,
            }}
          >
            {availabilityMessage || 'We do not currently serve this pin location.'}
          </Typography>
          <Typography
            sx={{
              mt: 0.7,
              mb: { xs: 1.8, sm: 3 },
              fontSize: { xs: 11, sm: 13 },
              color: COLORS.muted,
              lineHeight: 1.55,
            }}
          >
            Try moving your map pin inside an active service zone, such as Salt Lake
            Sector V or Ballygunge in Kolkata.
          </Typography>
          <Button
            fullWidth
            variant="contained"
            size="small"
            startIcon={<EditLocationAltIcon />}
            onClick={() => setPickerOpen(true)}
            sx={{
              maxWidth: { sm: 260 },
              minHeight: { xs: 40, sm: 44 },
              borderRadius: 2,
              bgcolor: COLORS.primary,
              fontSize: { xs: 11, sm: 13 },
              fontWeight: 750,
              textTransform: 'none',
              boxShadow: 'none',
              '&:hover': { bgcolor: COLORS.primaryDark, boxShadow: 'none' },
            }}
          >
            Pick Location on Map
          </Button>
        </Paper>
      ) : (
        <>
          {/* SEARCH */}
          <Box
            component="form"
            onSubmit={handleSearchSubmit}
            sx={{ mb: { xs: 1.2, sm: 2 } }}
          >
            <Box
  sx={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: { xs: 0.7, sm: 1.2 },
    maxWidth: 680,
  }}
>
              
<TextField
  fullWidth
  size="small"
  placeholder="Search home services..."
  value={searchInput}
  onChange={(e) => {
    const val = e.target.value;
    setSearchInput(val);
    if (!val.trim()) setAppliedSearch('');
  }}
  slotProps={{
    htmlInput: {
      'aria-label': 'Search services',
    },
    input: {
      startAdornment: (
        <InputAdornment position="start">
          <SearchIcon
            sx={{ color: COLORS.muted, fontSize: { xs: 18, sm: 20 } }}
          />
        </InputAdornment>
      ),
      endAdornment: searchInput ? (
        <InputAdornment position="end">
          <IconButton
            size="small"
            aria-label="Clear search"
            onClick={handleClearSearch}
            edge="end"
          >
            <ClearIcon fontSize="small" />
          </IconButton>
        </InputAdornment>
      ) : null,
    },
  }}
  sx={{
    '& .MuiOutlinedInput-root': {
      minHeight: { xs: 39, sm: 44 },
      borderRadius: 2,
      bgcolor: '#FFFFFF',
      fontSize: { xs: 11, sm: 13 },
    },
    '& .MuiOutlinedInput-notchedOutline': {
      borderColor: COLORS.border,
    },
  }}
/>

              <Button
                type="submit"
                variant="contained"
                aria-label="Search"
                startIcon={<SearchIcon sx={{ fontSize: { xs: 16, sm: 19 } }} />}
                sx={{
                  minWidth: { xs: 76, sm: 110 },
                  minHeight: { xs: 39, sm: 44 },
                  px: { xs: 1, sm: 2 },
                  borderRadius: 2,
                  bgcolor: COLORS.primary,
                  fontSize: { xs: 10.5, sm: 13 },
                  fontWeight: 750,
                  textTransform: 'none',
                  boxShadow: 'none',
                  '&:hover': { bgcolor: COLORS.primaryDark, boxShadow: 'none' },
                  '& .MuiButton-startIcon': { mr: { xs: 0.4, sm: 0.8 } },
                }}
              >
                Search
              </Button>
            </Box>
          </Box>

          {/* CATEGORY FILTERS */}
          <Box
            sx={{
              mb: { xs: 1.5, sm: 2.5 },
              mx: { xs: -1.5, sm: 0 },
              px: { xs: 1.5, sm: 0 },
              borderBottom: 1,
              borderColor: COLORS.border,
              display: {
                        xs: 'none',
                        md: 'block',
                      },
            }}
          >
            <Tabs
              value={selectedCategory}
              onChange={(_, val) => setSelectedCategory(val)}
              variant="scrollable"
              scrollButtons={false}
              allowScrollButtonsMobile
              sx={{
                minHeight: { xs: 36, sm: 44 },
                '& .MuiTabs-flexContainer': {
                  gap: { xs: 0.25, sm: 0.75 },
                },
                '& .MuiTab-root': {
                  minWidth: 'auto',
                  minHeight: { xs: 36, sm: 44 },
                  px: { xs: 1.25, sm: 2 },
                  py: 0.5,
                  fontSize: { xs: 10, sm: 12 },
                  fontWeight: 750,
                  textTransform: 'none',
                  color: COLORS.muted,
                },
                '& .Mui-selected': { color: `${COLORS.primary} !important` },
                '& .MuiTabs-indicator': {
                  height: 2.5,
                  borderRadius: 2,
                  bgcolor: COLORS.primary,
                },
              }}
            >
              {categories.map((cat) => (
                <Tab
                  key={cat}
                  label={cat === 'ALL' ? 'All Services' : cat}
                  value={cat}
                />
              ))}
            </Tabs>
          </Box>

          {/* SERVICE RESULTS */}
          {filteredServices.length === 0 ? (
            <Alert
              severity="info"
              action={
                (searchInput || selectedCategory !== 'ALL') && (
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => {
                      handleClearSearch();
                      setSelectedCategory('ALL');
                    }}
                    sx={{
                      fontSize: { xs: 10, sm: 12 },
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Reset
                  </Button>
                )
              }
              sx={{
                borderRadius: 2,
                fontSize: { xs: 11, sm: 13 },
                alignItems: 'center',
              }}
            >
              No matching services found in {zone?.zone_name}.
            </Alert>
          ) : (
            <Grid
              container
              spacing={{ xs: 1.2, sm: 2.5 }}
              sx={{ alignItems: 'stretch' }}
            >
{filteredServices.map((service) => (
  <Grid size={{ xs: 6, sm: 6, md: 4 }} key={service.id}>
    <ServiceCard
      service={service}
      onSelectService={handleSelectService}
    />
  </Grid>
))}
            </Grid>
          )}
        </>
      )}

      <CheckoutDrawer
        service={selectedService}
        open={Boolean(selectedService)}
        onClose={() => setSelectedService(null)}
        onRequireLogin={() => onRequireLogin?.(selectedService)}
      />
    </Container>
  );
}
