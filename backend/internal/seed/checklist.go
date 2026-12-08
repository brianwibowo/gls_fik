package seed

import (
	"encoding/json"
	"log"
	"strings"

	"gls_fik/backend/internal/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type defaultExecutionPoint struct {
	Criteria string `json:"criteria"`
	Point    string `json:"point"`
}

func defaultExecutionForCategory(categoryID string) string {
	var points []defaultExecutionPoint
	switch categoryID {
	case "cat-fx":
		points = []defaultExecutionPoint{
			{Criteria: "Sikap tubuh dan kelurusan postur (body alignment)", Point: "2,50 point"},
			{Criteria: "Ketepatan bentuk gerakan dan kelenturan", Point: "2,50 point"},
			{Criteria: "Kontrol keseimbangan dan kekuatan tumpuan", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan (stick landing) dan akhir gerakan", Point: "2,50 point"},
		}
	case "cat-ph":
		points = []defaultExecutionPoint{
			{Criteria: "Kelurusan kaki dan ujung kaki (toe point) saat circle", Point: "2,50 point"},
			{Criteria: "Kestabilan pinggul dan bahu di atas tumpuan tangan", Point: "2,50 point"},
			{Criteria: "Kontinuitas dan ritme putaran double leg circle", Point: "2,50 point"},
			{Criteria: "Sikap akhir dan kontrol turun alat", Point: "2,50 point"},
		}
	case "cat-sr":
		points = []defaultExecutionPoint{
			{Criteria: "Stabilitas gelang dan minim goyangan tali", Point: "2,50 point"},
			{Criteria: "Kekuatan bahu dan ketepatan posisi tahan (hold)", Point: "2,50 point"},
			{Criteria: "Kelurusan tubuh saat ayunan dan transisi", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan saat dismount", Point: "2,50 point"},
		}
	case "cat-vt":
		points = []defaultExecutionPoint{
			{Criteria: "Akselerasi lari awalan dan ketepatan hurdle", Point: "2,00 point"},
			{Criteria: "Tolakan papan pegas dan kontak tangan (block)", Point: "3,00 point"},
			{Criteria: "Bentuk tubuh pada fase layangan (flight)", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan (stick landing)", Point: "2,50 point"},
		}
	case "cat-pb":
		points = []defaultExecutionPoint{
			{Criteria: "Ketepatan tumpuan tangan dan posisi tubuh lurus", Point: "2,50 point"},
			{Criteria: "Amplitudo dan kontrol ayunan antar palang", Point: "2,50 point"},
			{Criteria: "Kelancaran transisi dan kekuatan support/kip", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan saat dismount", Point: "2,50 point"},
		}
	case "cat-hb":
		points = []defaultExecutionPoint{
			{Criteria: "Ketegangan tubuh (body tension) dan kelurusan kaki", Point: "2,50 point"},
			{Criteria: "Amplitudo ayunan dan kontrol pegangan palang", Point: "2,50 point"},
			{Criteria: "Ketepatan transisi, kip, dan putaran", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan saat dismount", Point: "2,50 point"},
		}
	default:
		points = []defaultExecutionPoint{
			{Criteria: "Sikap tubuh dan kelurusan postur", Point: "2,50 point"},
			{Criteria: "Ketepatan bentuk dan teknik gerakan", Point: "2,50 point"},
			{Criteria: "Kontrol keseimbangan dan ritme rangkaian", Point: "2,50 point"},
			{Criteria: "Kontrol pendaratan dan sikap akhir", Point: "2,50 point"},
		}
	}
	raw, err := json.Marshal(points)
	if err != nil {
		return "[]"
	}
	return string(raw)
}

func seedVideoExecutions(db *gorm.DB) {
	var videos []model.Video
	if err := db.Where("trim(coalesce(execution, '')) = '' OR execution LIKE '%-0,10 point%'").Find(&videos).Error; err != nil {
		log.Fatalf("Gagal membaca execution video: %v", err)
	}
	for _, video := range videos {
		def := defaultExecutionForCategory(video.CategoryID)
		if err := db.Model(&model.Video{}).Where("id = ?", video.ID).Update("execution", def).Error; err != nil {
			log.Fatalf("Gagal mengisi default execution video %s: %v", video.ID, err)
		}
	}
}

func seedVideoChecklists(db *gorm.DB) {
	var videos []model.Video
	if err := db.Find(&videos).Error; err != nil {
		log.Fatalf("Gagal membaca checklist video: %v", err)
	}
	for _, video := range videos {
		err := db.Transaction(func(tx *gorm.DB) error {
			var current model.Video
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&current, "id = ?", video.ID).Error; err != nil {
				return err
			}
			if current.ChecklistInitialized {
				return nil
			}
			var existingCount int64
			if err := tx.Model(&model.VideoChecklistItem{}).Where("video_id = ?", current.ID).Count(&existingCount).Error; err != nil {
				return err
			}
			if existingCount > 0 {
				if !current.ChecklistInitialized {
					return tx.Model(&current).Update("checklist_initialized", true).Error
				}
				return nil
			}
			level := 0
			switch strings.ToLower(strings.TrimSpace(current.Level)) {
			case "level 1", "foundation", "dasar", "1":
				level = 1
			case "level 2", "intermediate", "menengah", "2":
				level = 2
			case "level 3", "advanced", "mahir", "3":
				level = 3
			}
			if level == 0 && current.EpisodeNum >= 1 && current.EpisodeNum <= 3 {
				level = current.EpisodeNum
			}
			if level > 0 {
				var techniques []model.Technique
				if err := tx.Where("category_id = ? AND level = ?", current.CategoryID, level).Order("techniques.order ASC").Find(&techniques).Error; err != nil {
					return err
				}
				for i, t := range techniques {
					item := model.VideoChecklistItem{VideoID: current.ID, ID: t.ID, Name: t.Name, Order: i}
					if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&item).Error; err != nil {
						return err
					}
				}
			}
			return tx.Model(&current).Update("checklist_initialized", true).Error
		})
		if err != nil {
			log.Fatalf("Gagal menyiapkan checklist video: %v", err)
		}
	}
}
