pub fn patch_zoom_for_camera_radius(radius: f64) -> u32 {
    if radius > 2.6 {
        6
    } else if radius > 2.1 {
        7
    } else {
        8
    }
}

pub fn tile_for_lon_lat(lon: f64, lat: f64, z: u32) -> (u32, u32) {
    let n = (1_u32 << z) as f64;
    let x = ((lon + 180.0) / 360.0 * n).floor();
    let clamped_lat = lat.clamp(-85.05112878, 85.05112878);
    let lat_rad = clamped_lat.to_radians();
    let y = ((1.0 - (lat_rad.tan() + 1.0 / lat_rad.cos()).ln() / std::f64::consts::PI)
        / 2.0
        * n)
        .floor();
    (
        x.clamp(0.0, n - 1.0) as u32,
        y.clamp(0.0, n - 1.0) as u32,
    )
}

pub fn tile_keys_around(lon: f64, lat: f64, z: u32, radius: i32) -> Vec<String> {
    let n = 1_i32 << z;
    let (cx, cy) = tile_for_lon_lat(lon, lat, z);
    let mut keys = Vec::new();
    for dy in -radius..=radius {
        let y = cy as i32 + dy;
        if y < 0 || y >= n {
            continue;
        }
        for dx in -radius..=radius {
            let x = (cx as i32 + dx).rem_euclid(n);
            keys.push(format!("{z}/{x}/{y}"));
        }
    }
    keys
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn patch_zoom_matches_typescript_model() {
        assert_eq!(patch_zoom_for_camera_radius(2.8), 6);
        assert_eq!(patch_zoom_for_camera_radius(1.8), 8);
    }

    #[test]
    fn tile_keys_match_typescript_model() {
        let mut keys = tile_keys_around(0.0, 0.0, 3, 1);
        keys.sort();
        assert_eq!(
            keys,
            vec![
                "3/3/3", "3/3/4", "3/3/5",
                "3/4/3", "3/4/4", "3/4/5",
                "3/5/3", "3/5/4", "3/5/5",
            ]
        );
    }
}

pub mod wasm {
    use super::*;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn patch_zoom_for_camera_radius_js(radius: f64) -> u32 {
        patch_zoom_for_camera_radius(radius)
    }

    #[wasm_bindgen]
    pub fn tile_keys_around_js(
        lon: f64,
        lat: f64,
        z: u32,
        radius: i32,
    ) -> Vec<String> {
        tile_keys_around(lon, lat, z, radius)
    }
}
