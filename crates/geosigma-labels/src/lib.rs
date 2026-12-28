use geosigma_kernel::LonLat;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct LabelBox {
    pub anchor: LonLat,
    pub width: f64,
    pub height: f64,
}

pub fn boxes_overlap(a: LabelBox, b: LabelBox) -> bool {
    (a.anchor.lon - b.anchor.lon).abs() * 2.0 < a.width + b.width
        && (a.anchor.lat - b.anchor.lat).abs() * 2.0 < a.height + b.height
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_label_collision() {
        let a = LabelBox {
            anchor: LonLat { lon: 0.0, lat: 0.0 },
            width: 10.0,
            height: 4.0,
        };
        let b = LabelBox {
            anchor: LonLat { lon: 8.0, lat: 0.0 },
            width: 10.0,
            height: 4.0,
        };
        let c = LabelBox {
            anchor: LonLat { lon: 20.0, lat: 0.0 },
            width: 10.0,
            height: 4.0,
        };
        assert!(boxes_overlap(a, b));
        assert!(!boxes_overlap(a, c));
    }
}

pub mod wasm {
    use super::*;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn boxes_overlap_js(
        lon1: f64,
        lat1: f64,
        width1: f64,
        height1: f64,
        lon2: f64,
        lat2: f64,
        width2: f64,
        height2: f64,
    ) -> bool {
        boxes_overlap(
            LabelBox {
                anchor: LonLat { lon: lon1, lat: lat1 },
                width: width1,
                height: height1,
            },
            LabelBox {
                anchor: LonLat { lon: lon2, lat: lat2 },
                width: width2,
                height: height2,
            },
        )
    }
}
