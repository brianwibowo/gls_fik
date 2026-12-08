package seed

import (
	"encoding/json"
	"gls_fik/backend/internal/curriculum"
	"gls_fik/backend/internal/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"log"
)

func seedWordAssessments(db *gorm.DB) {
	err := db.Transaction(func(tx *gorm.DB) error {
		var videos []model.Video
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Order("id ASC").Find(&videos).Error; err != nil {
			return err
		}
		for i := range videos {
			if videos[i].ChecklistVersion == curriculum.Version() {
				continue
			}
			if _, err := curriculum.SyncVideo(tx, &videos[i]); err != nil {
				return err
			}
		}
		var reports []model.AthleteReport
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("athlete_report_items.order ASC") }).Where("coalesce(scoring_version, '') <> ?", curriculum.Version()).Find(&reports).Error; err != nil {
			return err
		}
		byID := map[string]model.Video{}
		for _, video := range videos {
			byID[video.ID] = video
		}
		for _, report := range reports {
			video, exists := byID[report.VideoID]
			if !exists {
				continue
			}
			previous, err := json.Marshal(report)
			if err != nil {
				return err
			}
			if !curriculum.RebaseReport(&report, video) {
				continue
			}
			if report.PreviousScoring == "" {
				report.PreviousScoring = string(previous)
			}
			if err := tx.Omit("Items").Save(&report).Error; err != nil {
				return err
			}
			if err := tx.Where("report_id = ?", report.ID).Delete(&model.AthleteReportItem{}).Error; err != nil {
				return err
			}
			if len(report.Items) > 0 {
				if err := tx.Create(&report.Items).Error; err != nil {
					return err
				}
			}
		}
		return nil
	})
	if err != nil {
		log.Fatalf("Gagal menyelaraskan penilaian dengan Word: %v", err)
	}
}
