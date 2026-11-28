
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../utils/api";



// get Active Banner
export const getActiveBannerList = createAsyncThunk(
  "activeBanner/getActiveBannerList",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/getactivebanner", {},{
        headers: {
          "Content-Type": "application/json", // optional in GET, but included here per request
        },
        withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to fetch active banners";
      return rejectWithValue(message);
    }
  }
);

// add banner
export const addBanner = createAsyncThunk(
  "activeBanner/addBanner",
  async (formDataToSend, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/addbanner", formDataToSend, {
          withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to add banner";
      return rejectWithValue(message);
    }
  }
);

// delete banner
export const deleteBanner = createAsyncThunk(
  "activeBanner/deleteBanner",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/deletebanner", id,{
        headers: {
          "Content-Type": "application/json", // optional in GET, but included here per request
        },
        withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to delete banner";
      return rejectWithValue(message);
    }
  }
);

// Banner V2 page: every banner that isn't deleted (active and paused), with
// the linked salon and the admin who added it.
export const getBannersV2 = createAsyncThunk(
  "activeBanner/getBannersV2",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/getbannersv2", {}, {
        headers: { "Content-Type": "application/json" },
        withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to fetch banners";
      return rejectWithValue(message);
    }
  }
);

// Edit a banner. FormData with `id` plus only the fields that change
// (name, description, place, type, store_id, issub, status, start_date,
// end_date, sort_order, color, and an optional new `image` file).
export const updateBanner = createAsyncThunk(
  "activeBanner/updateBanner",
  async (formDataToSend, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/updatebanner", formDataToSend, {
        withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to update banner";
      return rejectWithValue(message);
    }
  }
);

// Copy a banner; the copy starts paused.
export const duplicateBanner = createAsyncThunk(
  "activeBanner/duplicateBanner",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.post("/admin/app/duplicatebanner", { id }, {
        headers: { "Content-Type": "application/json" },
        withCredentials: false,
      });
      return response.data.data;
    } catch (error) {
      const message =
        error.response?.data?.error?.message ||
        error.message ||
        "Failed to duplicate banner";
      return rejectWithValue(message);
    }
  }
);


const initialState = {
  loading: false,
  error: null,
  success: false,
  allActiveBanners: [],
  // Banner V2 page. Its own flags, so a save doesn't blank the list.
  bannersV2: [],
  v2Loading: false,
  v2Error: null,
};

const allActiveBannersSlice = createSlice({
  name: "allActiveBanners",
  initialState,
  reducers: {
    resetAllActiveBannersState(state) {
      state.loading = false;
      state.error = null;
      state.success = false;
      state.allActiveBanners = [];
    },
  },
  extraReducers: (builder) => {
    builder

      // Get allActiveBanners list
      .addCase(getActiveBannerList.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getActiveBannerList.fulfilled, (state, action) => {
        state.loading = false;
        state.allActiveBanners = action.payload;
      })
      .addCase(getActiveBannerList.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch allActiveBanners";
      })

      // add banner
      .addCase(addBanner.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(addBanner.fulfilled, (state, action) => {
        state.loading = false;
        
      })
      .addCase(addBanner.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to add banner";
      })

    // delete banner
      .addCase(deleteBanner.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteBanner.fulfilled, (state, action) => {
        state.loading = false;
                
      })
      .addCase(deleteBanner.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to delete banner";
      })

      // Banner V2 list. Update / duplicate don't touch the V1 `loading` /
      // `error` (the V1 page would swap itself for a spinner or an error);
      // their callers read the thunk result instead.
      .addCase(getBannersV2.pending, (state) => {
        state.v2Loading = true;
        state.v2Error = null;
      })
      .addCase(getBannersV2.fulfilled, (state, action) => {
        state.v2Loading = false;
        state.bannersV2 = Array.isArray(action.payload) ? action.payload : [];
      })
      .addCase(getBannersV2.rejected, (state, action) => {
        state.v2Loading = false;
        state.v2Error = action.payload || "Failed to fetch banners";
      });

          
  },
});

export const { resetAllActiveBannersState } = allActiveBannersSlice.actions;
export default allActiveBannersSlice.reducer;
