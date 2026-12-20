
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  CardMedia,
  Chip,
  CircularProgress,
  LinearProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';

import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import AddIcon from '@mui/icons-material/Add';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import CloseIcon from '@mui/icons-material/Close';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';

import axiosClient from '../../../api/axiosClient';

const PAGE_SIZE = 12;
const MAX_FILES = 20;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

const GALLERY_CATEGORIES = [
  'GENERAL',
  'HOME_BANNER',
  'SERVICE',
  'PROMOTION',
  'PARTNER',
  'APP_CONTENT',
  'OTHER',
];

const formatBytes = (bytes = 0) => {
  if (!bytes) return '0 KB';

  const units = ['Bytes', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );

  return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const getErrorMessage = (error, fallback) =>
  error.response?.data?.error ||
  error.response?.data?.message ||
  error.message ||
  fallback;

const emptyGallery = {
  gallery_name: '',
  description: '',
  category: 'GENERAL',
};

export default function MediaGalleryTab() {
  const fileInputRef = useRef(null);

  const [galleries, setGalleries] = useState([]);
  const [selectedGallery, setSelectedGallery] = useState(null);
  const [assets, setAssets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [galleryDialog, setGalleryDialog] = useState(false);
  const [editingGallery, setEditingGallery] = useState(null);
  const [galleryForm, setGalleryForm] = useState(emptyGallery);

  const [deleteGalleryTarget, setDeleteGalleryTarget] = useState(null);
  const [deleteAssetTarget, setDeleteAssetTarget] = useState(null);

  const [editingAsset, setEditingAsset] = useState(null);
  const [assetForm, setAssetForm] = useState({
    title: '',
    description: '',
    is_active: true,
  });

  const [previewAsset, setPreviewAsset] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filterType, setFilterType] = useState('ALL');
  const [page, setPage] = useState(1);

  const loadGalleries = async (preserveSelection = true) => {
    setError('');

    try {
      const { data } = await axiosClient.get('/admin/media/galleries');
      const list = data.galleries || [];

      setGalleries(list);

      if (preserveSelection && selectedGallery) {
        const updated = list.find(
          (item) => String(item.id) === String(selectedGallery.id)
        );

        if (updated) {
          setSelectedGallery(updated);
        } else {
          setSelectedGallery(null);
          setAssets([]);
        }
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load media galleries.'));
    } finally {
      setLoading(false);
    }
  };

  const loadAssets = async (galleryId) => {
    if (!galleryId) {
      setAssets([]);
      return;
    }

    setAssetsLoading(true);
    setError('');

    try {
      const { data } = await axiosClient.get(
        `/admin/media/galleries/${galleryId}/assets`
      );

      setAssets(data.assets || []);
      setPage(1);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load gallery media.'));
    } finally {
      setAssetsLoading(false);
    }
  };

  useEffect(() => {
    loadGalleries(false);
    // Initial loading only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedGallery?.id) {
      loadAssets(selectedGallery.id);
    } else {
      setAssets([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGallery?.id]);

  // These totals are supplied by getMediaGalleries in the backend.
  // Display zero rather than misleading placeholder text when there are no files.
  const imageCount = galleries.reduce(
    (total, gallery) => total + Number(gallery.image_count || 0),
    0
  );

  const videoCount = galleries.reduce(
    (total, gallery) => total + Number(gallery.video_count || 0),
    0
  );

  const filteredAssets = useMemo(() => {
    if (filterType === 'ALL') return assets;
    return assets.filter((asset) => asset.media_type === filterType);
  }, [assets, filterType]);

  const pageCount = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));

  const paginatedAssets = filteredAssets.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  const openCreateGallery = () => {
    setEditingGallery(null);
    setGalleryForm(emptyGallery);
    setGalleryDialog(true);
  };

  const openEditGallery = (gallery, event) => {
    event?.stopPropagation();

    setEditingGallery(gallery);
    setGalleryForm({
      gallery_name: gallery.gallery_name || '',
      description: gallery.description || '',
      category: gallery.category || 'GENERAL',
    });

    setGalleryDialog(true);
  };

  const closeGalleryDialog = () => {
    if (saving) return;
    setGalleryDialog(false);
    setEditingGallery(null);
  };

  const handleSaveGallery = async (event) => {
    event.preventDefault();

    const galleryName = galleryForm.gallery_name.trim();

    if (!galleryName) {
      setError('Please enter a gallery name.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');

    try {
      if (editingGallery) {
        await axiosClient.patch(
          `/admin/media/galleries/${editingGallery.id}`,
          {
            gallery_name: galleryName,
            description: galleryForm.description,
            category: galleryForm.category,
          }
        );

        setNotice('Gallery updated successfully.');
      } else {
        const { data } = await axiosClient.post(
          '/admin/media/galleries',
          {
            gallery_name: galleryName,
            description: galleryForm.description,
            category: galleryForm.category,
          }
        );

        setNotice('Gallery created successfully.');

        if (data.gallery) {
          setSelectedGallery(data.gallery);
        }
      }

      setGalleryDialog(false);
      setEditingGallery(null);
      await loadGalleries(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to save gallery.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSelectGallery = (gallery) => {
    setSelectedGallery(gallery);
    setFilterType('ALL');
    setPage(1);
    setSelectedFiles([]);
    setNotice('');
    setError('');
  };

  const handleToggleGallery = async (gallery) => {
    setError('');
    setNotice('');

    try {
      await axiosClient.patch(`/admin/media/galleries/${gallery.id}`, {
        is_active: !gallery.is_active,
      });

      setNotice(
        `Gallery ${gallery.is_active ? 'deactivated' : 'activated'} successfully.`
      );

      await loadGalleries();
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update gallery status.'));
    }
  };

  const handleDeleteGallery = async () => {
    if (!deleteGalleryTarget) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.delete(
        `/admin/media/galleries/${deleteGalleryTarget.id}`
      );

      if (
        String(selectedGallery?.id) === String(deleteGalleryTarget.id)
      ) {
        setSelectedGallery(null);
        setAssets([]);
      }

      setNotice('Gallery deleted. Its Cloudinary media files were retained.');
      setDeleteGalleryTarget(null);
      await loadGalleries(false);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete gallery.'));
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';

    if (!files.length) return;

    setError('');
    setNotice('');
    const validFiles = [];
    const rejected = [];

    files.forEach((file) => {
      const allowed =
        file.type.startsWith('image/') ||
        file.type.startsWith('video/');

      if (!allowed) {
        rejected.push(`${file.name}: unsupported file type`);
      } else if (file.size > MAX_FILE_SIZE) {
        rejected.push(`${file.name}: exceeds 20 MB`);
      } else {
        validFiles.push(file);
      }
    });

    const combined = [...selectedFiles, ...validFiles];

    if (combined.length > MAX_FILES) {
      setError(`You can upload a maximum of ${MAX_FILES} files at a time.`);
      setSelectedFiles(combined.slice(0, MAX_FILES));
    } else {
      setSelectedFiles(combined);
      setError(
        rejected.length
          ? rejected.join('. ')
          : validFiles.length
            ? ''
            : 'No supported files were selected.'
      );
    }
  };

  const removeSelectedFile = (index) => {
    setSelectedFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  const handleUpload = async () => {
    if (!selectedGallery) {
      setError('Please select a gallery first.');
      return;
    }

    if (!selectedFiles.length) {
      setError('Please select at least one image or video.');
      return;
    }

    const formData = new FormData();

    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });

    setUploading(true);
    setUploadProgress(0);
    setError('');
    setNotice('');

    try {
      const { data } = await axiosClient.post(
        `/admin/media/galleries/${selectedGallery.id}/assets`,
        formData,
        {
          // The browser must set multipart/form-data with its boundary.
          // Override the axios instance's JSON default for this request.
          headers: { 'Content-Type': undefined },
          onUploadProgress: (event) => {
            if (event.total) {
              setUploadProgress(
                Math.min(100, Math.round((event.loaded * 100) / event.total))
              );
            }
          },
        }
      );

      setNotice(
        data.message || 'Media files uploaded successfully.'
      );

      setSelectedFiles([]);
      setUploadProgress(100);
      await Promise.all([
        loadAssets(selectedGallery.id),
        loadGalleries(),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Media upload failed.'));
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const openEditAsset = (asset) => {
    setEditingAsset(asset);
    setAssetForm({
      title: asset.title || '',
      description: asset.description || '',
      is_active: asset.is_active ?? true,
    });
  };

  const handleSaveAsset = async (event) => {
    event.preventDefault();

    if (!editingAsset) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.patch(
        `/admin/media/assets/${editingAsset.id}`,
        {
          title: assetForm.title.trim(),
          description: assetForm.description,
          is_active: assetForm.is_active,
        }
      );

      setEditingAsset(null);
      setNotice('Media details updated successfully.');

      await loadAssets(selectedGallery.id);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update media details.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAsset = async () => {
    if (!deleteAssetTarget) return;

    setSaving(true);
    setError('');
    setNotice('');

    try {
      await axiosClient.delete(
        `/admin/media/assets/${deleteAssetTarget.id}`
      );

      setDeleteAssetTarget(null);
      setNotice('Media asset deleted successfully.');

      await Promise.all([
        loadAssets(selectedGallery.id),
        loadGalleries(),
      ]);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to delete media asset.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUrl = async (url) => {
    if (!url) {
      setError('No media URL is available.');
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setNotice('Media URL copied to clipboard.');
    } catch {
      setError('Unable to copy URL. Please copy it manually.');
    }
  };

  const handleCopyAllUrls = async () => {
    const urls = assets
      .filter((asset) => asset.public_url)
      .map((asset) => asset.public_url)
      .join('\n');

    if (!urls) {
      setError('No media URLs available in this gallery.');
      return;
    }

    await handleCopyUrl(urls);
  };

  const renderMediaPreview = (asset, compact = false) => {
    if (asset.media_type === 'VIDEO') {
      return (
        <Box
          sx={{
            height: compact ? 90 : 220,
            bgcolor: '#111827',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {asset.thumbnail_url ? (
            <Box
              component="img"
              src={asset.thumbnail_url}
              alt={asset.title}
              sx={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: 0.8,
              }}
            />
          ) : (
            <MovieOutlinedIcon
              sx={{ fontSize: 52, color: 'white' }}
            />
          )}

          <MovieOutlinedIcon
            sx={{
              position: 'absolute',
              color: 'white',
              fontSize: compact ? 25 : 38,
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.7))',
            }}
          />
        </Box>
      );
    }

    return (
      <CardMedia
        component="img"
        image={asset.thumbnail_url || asset.public_url}
        alt={asset.title}
        sx={{
          height: compact ? 90 : 220,
          objectFit: 'cover',
          bgcolor: 'action.hover',
        }}
      />
    );
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 1480,
        mx: 'auto',
        px: { xs: 1, sm: 2, md: 2.5 },
        py: { xs: 1.5, md: 2.5 },
        '& .MuiCard-root': { borderColor: 'rgba(148,163,184,.24)' },
        '& .MuiButton-root': { textTransform: 'none', fontWeight: 700, borderRadius: 2.5 },
      }}
    >
      {/* Header */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        spacing={2}
        mb={3}
      >
        <Box>
          <Typography
            variant="h4"
            fontWeight={800}
            letterSpacing="-0.035em"
            sx={{ fontSize: { xs: '1.55rem', sm: '2rem' }, color: '#172554' }}
          >
            Media Library
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Organise, preview and manage the images and videos used across UrbanService.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => {
              loadGalleries();
              if (selectedGallery) loadAssets(selectedGallery.id);
            }}
          >
            Refresh
          </Button>

          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateGallery}
          >
            Create Gallery
          </Button>
        </Stack>
      </Stack>

      {/* Alerts */}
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

      {/* Summary cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
          },
          gap: 2,
          mb: 3,
        }}
      >
        {[
          {
            label: 'Total Galleries',
            value: galleries.length,
            icon: <CollectionsOutlinedIcon />,
            color: '#1565c0',
          },
          {
            label: 'Active Galleries',
            value: galleries.filter((g) => g.is_active).length,
            icon: <CheckCircleOutlineIcon />,
            color: '#16845b',
          },
          {
            label: 'Images',
            value: imageCount,
            icon: <ImageOutlinedIcon />,
            color: '#7b4bc4',
          },
          {
            label: 'Videos',
            value: videoCount,
            icon: <MovieOutlinedIcon />,
            color: '#d97706',
          },
        ].map((item) => (
          <Card
            key={item.label}
            variant="outlined"
            sx={{ borderRadius: 3, height: '100%', boxShadow: '0 3px 14px rgba(15,23,42,.035)', transition: 'box-shadow .2s ease, transform .2s ease', '&:hover': { boxShadow: '0 8px 24px rgba(15,23,42,.07)', transform: 'translateY(-2px)' } }}
          >
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar
                  sx={{
                    bgcolor: `${item.color}15`,
                    color: item.color,
                    width: 42,
                    height: 42,
                  }}
                >
                  {item.icon}
                </Avatar>
                <Box minWidth={0}>
                  <Typography
                    variant="h5"
                    fontWeight={800}
                    lineHeight={1.2}
                  >
                    {item.value}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                  >
                    {item.label}
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Gallery list */}
      <Typography variant="subtitle1" fontWeight={800} mb={1.5}>
        Your Galleries
      </Typography>

      {galleries.length === 0 ? (
        <Card
          variant="outlined"
          sx={{
            borderRadius: 3,
            textAlign: 'center',
            py: 5,
            mb: 3,
          }}
        >
          <CollectionsOutlinedIcon
            sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }}
          />
          <Typography fontWeight={700}>
            No galleries created yet
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            mb={2}
          >
            Create your first gallery to organise your media files.
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openCreateGallery}
          >
            Create First Gallery
          </Button>
        </Card>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(3, minmax(0, 1fr))',
            },
            gap: 2,
            mb: 4,
          }}
        >
          {galleries.map((gallery) => {
            const selected =
              String(selectedGallery?.id) === String(gallery.id);

            return (
              <Card
                key={gallery.id}
                variant="outlined"
                onClick={() => handleSelectGallery(gallery)}
                sx={{
                  borderRadius: 3,
                  boxShadow: selected ? '0 8px 24px rgba(37,99,235,.10)' : '0 2px 10px rgba(15,23,42,.025)',
                  cursor: 'pointer',
                  transition: 'all .2s ease',
                  borderColor: selected ? 'primary.main' : 'divider',
                  borderWidth: selected ? 2 : 1,
                  bgcolor: selected ? 'action.selected' : 'background.paper',
                  '&:hover': {
                    borderColor: 'primary.main',
                    transform: 'translateY(-2px)',
                    boxShadow: 2,
                  },
                }}
              >
                <CardContent>
                  <Stack
                    direction="row"
                    alignItems="flex-start"
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Stack direction="row" spacing={1.2} minWidth={0}>
                      <Avatar
                        variant="rounded"
                        sx={{
                          bgcolor: 'primary.50',
                          color: 'primary.main',
                        }}
                      >
                        <CollectionsOutlinedIcon />
                      </Avatar>

                      <Box minWidth={0}>
                        <Typography fontWeight={800} noWrap>
                          {gallery.gallery_name}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                        >
                          {gallery.category || 'GENERAL'}
                        </Typography>
                      </Box>
                    </Stack>

                    <Chip
                      size="small"
                      label={gallery.is_active ? 'Active' : 'Inactive'}
                      color={gallery.is_active ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </Stack>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mt: 1.5,
                      minHeight: 38,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {gallery.description || 'No description provided.'}
                  </Typography>

                  <Divider sx={{ my: 1.5 }} />

                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                  >
                    <Typography variant="caption" color="text.secondary">
                      {gallery.media_count || 0} media file(s)
                    </Typography>

                    <Stack direction="row" spacing={0.5}>
                      <Tooltip title="Edit gallery">
                        <IconButton
                          size="small"
                          onClick={(event) =>
                            openEditGallery(gallery, event)
                          }
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip
                        title={
                          gallery.is_active
                            ? 'Deactivate gallery'
                            : 'Activate gallery'
                        }
                      >
                        <IconButton
                          size="small"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleToggleGallery(gallery);
                          }}
                        >
                          <CheckCircleOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="Delete gallery">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={(event) => {
                            event.stopPropagation();
                            setDeleteGalleryTarget(gallery);
                          }}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            );
          })}
        </Box>
      )}

      {/* Selected gallery */}
      {selectedGallery && (
        <Card
          variant="outlined"
          sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: '0 8px 28px rgba(15,23,42,.045)' }}
        >
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={2}
              mb={2}
            >
              <Box>
                <Typography variant="h6" fontWeight={800}>
                  {selectedGallery.gallery_name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Manage the files in this gallery.
                </Typography>
              </Box>

              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<ContentCopyOutlinedIcon />}
                  onClick={handleCopyAllUrls}
                  disabled={!assets.length}
                >
                  Copy All URLs
                </Button>

                <Button
                  size="small"
                  variant="contained"
                  startIcon={<CloudUploadOutlinedIcon />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Add Media
                </Button>
              </Stack>
            </Stack>

            {/* Upload area */}
            <input
              ref={fileInputRef}
              type="file"
              hidden
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              onChange={handleFileSelection}
            />

            <Box
              role="button"
              tabIndex={0}
              aria-label="Select images or videos to upload"
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onClick={() => !uploading && fileInputRef.current?.click()}
              sx={{
                border: '2px dashed',
                borderColor: 'divider',
                borderRadius: 3,
                p: { xs: 2.5, sm: 3.5 },
                outline: 'none',
                transition: 'all .2s ease',
                textAlign: 'center',
                cursor: 'pointer',
                bgcolor: 'rgba(37,99,235,.035)',
                '&:hover': {
                  borderColor: 'primary.main',
                  bgcolor: 'rgba(37,99,235,.07)',
                },
              }}
            >
              <AddPhotoAlternateOutlinedIcon
                sx={{ fontSize: 38, color: 'primary.main' }}
              />
              <Typography fontWeight={700}>
                Select images or videos
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Maximum 20 files per batch, 20 MB per file.
                JPG, PNG, WEBP, GIF, MP4, WEBM and MOV.
              </Typography>
            </Box>

            {selectedFiles.length > 0 && (
              <Box mt={2}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1}
                >
                  <Typography fontWeight={700}>
                    Selected files ({selectedFiles.length})
                  </Typography>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setSelectedFiles([])}
                  >
                    Clear all
                  </Button>
                </Stack>

                <Stack spacing={1}>
                  {selectedFiles.map((file, index) => (
                    <Stack
                      key={`${file.name}-${index}`}
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 2,
                        p: 1,
                      }}
                    >
                      {file.type.startsWith('video/') ? (
                        <MovieOutlinedIcon color="secondary" />
                      ) : (
                        <ImageOutlinedIcon color="primary" />
                      )}

                      <Box flex={1} minWidth={0}>
                        <Typography variant="body2" noWrap fontWeight={600}>
                          {file.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatBytes(file.size)}
                        </Typography>
                      </Box>

                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => removeSelectedFile(index)}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  ))}
                </Stack>

                {uploading && (
                  <Box sx={{ mt: 2 }}>
                    <Stack direction="row" justifyContent="space-between" mb={0.75}>
                      <Typography variant="caption" color="text.secondary">
                        Uploading files to secure media storage
                      </Typography>
                      <Typography variant="caption" fontWeight={700}>
                        {uploadProgress}%
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant={uploadProgress ? 'determinate' : 'indeterminate'}
                      value={uploadProgress}
                      sx={{ height: 7, borderRadius: 99 }}
                    />
                  </Box>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  sx={{ mt: 2, py: 1.2, borderRadius: 2.5, fontWeight: 700 }}
                  startIcon={
                    uploading ? (
                      <CircularProgress size={17} color="inherit" />
                    ) : (
                      <CloudUploadOutlinedIcon />
                    )
                  }
                  disabled={uploading || selectedFiles.length === 0}
                  onClick={handleUpload}
                >
                  {uploading
                    ? 'Uploading media...'
                    : `Upload ${selectedFiles.length} file(s)`}
                </Button>
              </Box>
            )}

            <Divider sx={{ my: 3 }} />

            {/* Media toolbar */}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ xs: 'stretch', sm: 'center' }}
              spacing={1.5}
              mb={2}
            >
              <Box>
                <Typography fontWeight={800}>
                  Media Library
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {filteredAssets.length} file(s) displayed
                </Typography>
              </Box>

              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel>Media Type</InputLabel>
                <Select
                  value={filterType}
                  label="Media Type"
                  onChange={(event) => {
                    setFilterType(event.target.value);
                    setPage(1);
                  }}
                >
                  <MenuItem value="ALL">All Media</MenuItem>
                  <MenuItem value="IMAGE">Images</MenuItem>
                  <MenuItem value="VIDEO">Videos</MenuItem>
                </Select>
              </FormControl>
            </Stack>

            {assetsLoading ? (
              <Box display="flex" justifyContent="center" py={5}>
                <CircularProgress />
              </Box>
            ) : filteredAssets.length === 0 ? (
              <Box textAlign="center" py={5}>
                <InsertDriveFileOutlinedIcon
                  sx={{ fontSize: 42, color: 'text.disabled' }}
                />
                <Typography fontWeight={700} mt={1}>
                  No media files found
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Upload images or videos to this gallery.
                </Typography>
              </Box>
            ) : (
              <>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'repeat(2, minmax(0, 1fr))',
                      sm: 'repeat(3, minmax(0, 1fr))',
                      md: 'repeat(4, minmax(0, 1fr))',
                    },
                    gap: 2,
                  }}
                >
                  {paginatedAssets.map((asset) => (
                    <Card
                      key={asset.id}
                      variant="outlined"
                      sx={{
                        borderRadius: 3,
                        overflow: 'hidden',
                        boxShadow: '0 2px 10px rgba(15,23,42,.035)',
                        transition: 'transform .2s ease, box-shadow .2s ease',
                        '&:hover': { transform: 'translateY(-3px)', boxShadow: '0 10px 24px rgba(15,23,42,.10)' },
                        minWidth: 0,
                      }}
                    >
                      <Box
                        sx={{ position: 'relative', cursor: 'pointer' }}
                        onClick={() => setPreviewAsset(asset)}
                      >
                        {renderMediaPreview(asset)}

                        <Chip
                          size="small"
                          label={asset.media_type}
                          color={
                            asset.media_type === 'VIDEO'
                              ? 'secondary'
                              : 'primary'
                          }
                          sx={{
                            position: 'absolute',
                            top: 8,
                            left: 8,
                            fontSize: 10,
                          }}
                        />

                        <IconButton
                          size="small"
                          sx={{
                            position: 'absolute',
                            right: 7,
                            bottom: 7,
                            bgcolor: 'rgba(0,0,0,.55)',
                            color: 'white',
                            '&:hover': {
                              bgcolor: 'rgba(0,0,0,.8)',
                            },
                          }}
                        >
                          <VisibilityOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Box>

                      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
                        <Typography
                          variant="body2"
                          fontWeight={700}
                          noWrap
                          title={asset.title}
                        >
                          {asset.title}
                        </Typography>

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          mt={0.5}
                        >
                          <Typography
                            variant="caption"
                            color="text.secondary"
                          >
                            {formatBytes(Number(asset.file_size))}
                          </Typography>

                          <Chip
                            size="small"
                            label={asset.is_active ? 'Active' : 'Inactive'}
                            color={asset.is_active ? 'success' : 'default'}
                            variant="outlined"
                            sx={{ height: 21, fontSize: 10 }}
                          />
                        </Stack>

                        <Divider sx={{ my: 1 }} />

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                        >
                          <Tooltip title="Preview">
                            <IconButton
                              size="small"
                              onClick={() => setPreviewAsset(asset)}
                            >
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Copy public URL">
                            <IconButton
                              size="small"
                              onClick={() => handleCopyUrl(asset.public_url)}
                            >
                              <ContentCopyOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Edit details">
                            <IconButton
                              size="small"
                              onClick={() => openEditAsset(asset)}
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title="Delete media">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => setDeleteAssetTarget(asset)}
                            >
                              <DeleteOutlineIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Box>

                {pageCount > 1 && (
                  <Stack alignItems="center" mt={3}>
                    <Pagination
                      count={pageCount}
                      page={page}
                      onChange={(_, value) => setPage(value)}
                      color="primary"
                      shape="rounded"
                    />
                  </Stack>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Gallery Dialog */}
      <Dialog
        open={galleryDialog}
        onClose={closeGalleryDialog}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {editingGallery ? 'Edit Gallery' : 'Create New Gallery'}
        </DialogTitle>

        <Box component="form" onSubmit={handleSaveGallery}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Gallery Name"
                value={galleryForm.gallery_name}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    gallery_name: event.target.value,
                  }))
                }
                required
                fullWidth
                autoFocus
              />

              <TextField
                select
                label="Category"
                value={galleryForm.category}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    category: event.target.value,
                  }))
                }
                fullWidth
              >
                {GALLERY_CATEGORIES.map((category) => (
                  <MenuItem key={category} value={category}>
                    {category.replaceAll('_', ' ')}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label="Description"
                value={galleryForm.description}
                onChange={(event) =>
                  setGalleryForm((previous) => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                multiline
                minRows={3}
                fullWidth
              />
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button
              onClick={closeGalleryDialog}
              color="inherit"
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : editingGallery ? 'Save Changes' : 'Create Gallery'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit Asset Dialog */}
      <Dialog
        open={Boolean(editingAsset)}
        onClose={() => !saving && setEditingAsset(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Edit Media Details</DialogTitle>

        <Box component="form" onSubmit={handleSaveAsset}>
          <DialogContent dividers>
            <Stack spacing={2}>
              <TextField
                label="Media Title"
                value={assetForm.title}
                onChange={(event) =>
                  setAssetForm((previous) => ({
                    ...previous,
                    title: event.target.value,
                  }))
                }
                required
                fullWidth
              />

              <TextField
                label="Description"
                value={assetForm.description}
                onChange={(event) =>
                  setAssetForm((previous) => ({
                    ...previous,
                    description: event.target.value,
                  }))
                }
                multiline
                minRows={3}
                fullWidth
              />

              <FormControl fullWidth size="small">
                <InputLabel>Status</InputLabel>
                <Select
                  label="Status"
                  value={assetForm.is_active ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(event) =>
                    setAssetForm((previous) => ({
                      ...previous,
                      is_active: event.target.value === 'ACTIVE',
                    }))
                  }
                >
                  <MenuItem value="ACTIVE">Active</MenuItem>
                  <MenuItem value="INACTIVE">Inactive</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </DialogContent>

          <DialogActions>
            <Button
              color="inherit"
              onClick={() => setEditingAsset(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Media Preview Dialog */}
      <Dialog
        open={Boolean(previewAsset)}
        onClose={() => setPreviewAsset(null)}
        fullWidth
        maxWidth="md"
      >
        {previewAsset && (
          <>
            <DialogTitle>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
              >
                <Typography fontWeight={800} noWrap>
                  {previewAsset.title}
                </Typography>
                <IconButton onClick={() => setPreviewAsset(null)}>
                  <CloseIcon />
                </IconButton>
              </Stack>
            </DialogTitle>

            <DialogContent dividers>
              {previewAsset.media_type === 'VIDEO' ? (
                <Box
                  component="video"
                  src={previewAsset.public_url}
                  controls
                  playsInline
                  sx={{
                    width: '100%',
                    maxHeight: 520,
                    bgcolor: '#111',
                    borderRadius: 2,
                  }}
                />
              ) : (
                <Box
                  component="img"
                  src={previewAsset.public_url}
                  alt={previewAsset.title}
                  sx={{
                    display: 'block',
                    width: '100%',
                    maxHeight: 520,
                    objectFit: 'contain',
                    borderRadius: 2,
                  }}
                />
              )}

              {previewAsset.description && (
                <Typography variant="body2" color="text.secondary" mt={2}>
                  {previewAsset.description}
                </Typography>
              )}

              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                mt={2}
              >
                Public URL
              </Typography>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                mt={0.5}
              >
                <TextField
                  size="small"
                  value={previewAsset.public_url || ''}
                  fullWidth
                  slotProps={{ input: { readOnly: true } }}
                />
                <Button
                  variant="outlined"
                  startIcon={<ContentCopyOutlinedIcon />}
                  onClick={() => handleCopyUrl(previewAsset.public_url)}
                >
                  Copy URL
                </Button>
              </Stack>
            </DialogContent>

            <DialogActions>
              <Button onClick={() => setPreviewAsset(null)}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Delete Gallery Confirmation */}
      <Dialog
        open={Boolean(deleteGalleryTarget)}
        onClose={() => !saving && setDeleteGalleryTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Gallery?</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Delete{' '}
            <strong>{deleteGalleryTarget?.gallery_name}</strong>?
          </Typography>

          <Alert severity="warning" sx={{ mt: 2 }}>
            Gallery associations will be removed. The original Cloudinary
            files will remain stored.
          </Alert>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setDeleteGalleryTarget(null)}
            color="inherit"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteGallery}
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete Gallery'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Asset Confirmation */}
      <Dialog
        open={Boolean(deleteAssetTarget)}
        onClose={() => !saving && setDeleteAssetTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Media Asset?</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Permanently delete{' '}
            <strong>{deleteAssetTarget?.title}</strong>?
          </Typography>
          <Alert severity="warning" sx={{ mt: 2 }}>
            This action also deletes the original file from Cloudinary.
            The backend will prevent deletion if the asset is still
            associated with any gallery.
          </Alert>
        </DialogContent>

        <DialogActions>
          <Button
            onClick={() => setDeleteAssetTarget(null)}
            color="inherit"
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteAsset}
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete Media'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
