package handler

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"gls_fik/backend/internal/config"
	"gls_fik/backend/internal/curriculum"
	"gls_fik/backend/internal/model"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type athleteReportItemInput struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Status string `json:"status"`
	Note   string `json:"note"`
}

type athleteReportRequest struct {
	AthleteName string                   `json:"athleteName"`
	Club        string                   `json:"club"`
	Region      string                   `json:"region"`
	Items       []athleteReportItemInput `json:"items"`
}

type AthleteReportResponse struct {
	ID              string                    `json:"id"`
	UserID          string                    `json:"userId"`
	CoachName       string                    `json:"coachName"`
	VideoID         string                    `json:"videoId"`
	VideoTitle      string                    `json:"videoTitle"`
	VideoLevel      string                    `json:"videoLevel"`
	CategoryID      string                    `json:"categoryId"`
	CategoryName    string                    `json:"categoryName"`
	AthleteName     string                    `json:"athleteName"`
	Club            string                    `json:"club"`
	Region          string                    `json:"region"`
	TotalCount      int                       `json:"totalCount"`
	MasteredCount   int                       `json:"masteredCount"`
	UnmasteredCount int                       `json:"unmasteredCount"`
	Percentage      float64                   `json:"percentage"`
	EarnedPoints    float64                   `json:"earnedPoints"`
	TotalPoints     float64                   `json:"totalPoints"`
	ScoringVersion  string                    `json:"scoringVersion"`
	Items           []model.AthleteReportItem `json:"items"`
	CreatedAt       time.Time                 `json:"createdAt"`
	UpdatedAt       time.Time                 `json:"updatedAt"`
}

type VideoReportsListResponse struct {
	Reports       []AthleteReportResponse `json:"reports"`
	RecentClubs   []string                `json:"recentClubs"`
	RecentRegions []string                `json:"recentRegions"`
}

func newReportID() (string, error) {
	var raw [12]byte
	if _, err := rand.Read(raw[:]); err != nil {
		return "", err
	}
	return "rep-" + hex.EncodeToString(raw[:]), nil
}

func normalizeReportStatus(status string) string {
	if status == "understood" {
		return "understood"
	}
	return "pending"
}

func validateReportRequest(req *athleteReportRequest) string {
	req.AthleteName = strings.TrimSpace(req.AthleteName)
	req.Club = strings.TrimSpace(req.Club)
	req.Region = strings.TrimSpace(req.Region)
	if req.AthleteName == "" || utf8.RuneCountInString(req.AthleteName) > 128 {
		return "Nama atlet wajib diisi (maksimal 128 karakter)."
	}
	if req.Club == "" || utf8.RuneCountInString(req.Club) > 128 {
		return "Klub wajib diisi (maksimal 128 karakter)."
	}
	if req.Region == "" || utf8.RuneCountInString(req.Region) > 128 {
		return "Daerah wajib diisi (maksimal 128 karakter)."
	}
	if len(req.Items) > 200 {
		return "Jumlah poin checklist melebihi batas maksimal."
	}
	for i := range req.Items {
		req.Items[i].ID = strings.TrimSpace(req.Items[i].ID)
		req.Items[i].Name = strings.TrimSpace(req.Items[i].Name)
		req.Items[i].Note = strings.TrimSpace(req.Items[i].Note)
		if utf8.RuneCountInString(req.Items[i].Note) > 2000 {
			return "Catatan tiap item maksimal 2000 karakter."
		}
	}
	return ""
}

func enrichReports(reports []model.AthleteReport) []AthleteReportResponse {
	videoIDs := make([]string, 0, len(reports))
	categoryIDs := make([]string, 0, len(reports))
	seenVideos := map[string]struct{}{}
	seenCategories := map[string]struct{}{}
	for _, r := range reports {
		if _, ok := seenVideos[r.VideoID]; !ok {
			seenVideos[r.VideoID] = struct{}{}
			videoIDs = append(videoIDs, r.VideoID)
		}
		if _, ok := seenCategories[r.CategoryID]; !ok {
			seenCategories[r.CategoryID] = struct{}{}
			categoryIDs = append(categoryIDs, r.CategoryID)
		}
	}

	videoMap := map[string]model.Video{}
	if len(videoIDs) > 0 {
		var videos []model.Video
		config.DB.Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB { return db.Order("video_checklist_items.order ASC") }).Where("id IN ?", videoIDs).Find(&videos)
		for _, v := range videos {
			videoMap[v.ID] = v
		}
	}

	categoryMap := map[string]model.Category{}
	if len(categoryIDs) > 0 {
		var categories []model.Category
		config.DB.Where("id IN ?", categoryIDs).Find(&categories)
		for _, cat := range categories {
			categoryMap[cat.ID] = cat
		}
	}

	result := make([]AthleteReportResponse, 0, len(reports))
	for _, r := range reports {
		v := videoMap[r.VideoID]
		cat := categoryMap[r.CategoryID]
		items := r.Items
		totalCount := r.TotalCount
		unmasteredCount := r.UnmasteredCount
		if len(items) == 0 && len(v.ChecklistItems) > 0 {
			items = make([]model.AthleteReportItem, 0, len(v.ChecklistItems))
			for i, def := range v.ChecklistItems {
				items = append(items, model.AthleteReportItem{
					ReportID: r.ID,
					ItemID:   def.ID,
					Name:     def.Name,
					Points:   def.Points,
					Status:   "pending",
					Note:     "",
					Order:    i,
				})
			}
			totalCount = len(items)
			unmasteredCount = totalCount - r.MasteredCount
		} else if items == nil {
			items = []model.AthleteReportItem{}
		}
		earnedPoints, totalPoints, _ := curriculum.ReportScore(items)
		result = append(result, AthleteReportResponse{
			ID:              r.ID,
			UserID:          r.UserID,
			CoachName:       r.CoachName,
			VideoID:         r.VideoID,
			VideoTitle:      v.Title,
			VideoLevel:      v.Level,
			CategoryID:      r.CategoryID,
			CategoryName:    cat.Name,
			AthleteName:     r.AthleteName,
			Club:            r.Club,
			Region:          r.Region,
			TotalCount:      totalCount,
			MasteredCount:   r.MasteredCount,
			UnmasteredCount: unmasteredCount,
			Percentage:      r.Percentage,
			EarnedPoints:    earnedPoints,
			TotalPoints:     totalPoints,
			ScoringVersion:  r.ScoringVersion,
			Items:           items,
			CreatedAt:       r.CreatedAt,
			UpdatedAt:       r.UpdatedAt,
		})
	}
	return result
}

func collectRecentSuggestions(userID string) ([]string, []string) {
	var rows []struct {
		Club   string
		Region string
	}
	config.DB.Model(&model.AthleteReport{}).
		Select("club, region").
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Limit(100).
		Scan(&rows)

	clubs := make([]string, 0)
	regions := make([]string, 0)
	seenClub := map[string]struct{}{}
	seenRegion := map[string]struct{}{}

	for _, row := range rows {
		club := strings.TrimSpace(row.Club)
		if club != "" {
			key := strings.ToLower(club)
			if _, ok := seenClub[key]; !ok && len(clubs) < 12 {
				seenClub[key] = struct{}{}
				clubs = append(clubs, club)
			}
		}
		region := strings.TrimSpace(row.Region)
		if region != "" {
			key := strings.ToLower(region)
			if _, ok := seenRegion[key]; !ok && len(regions) < 12 {
				seenRegion[key] = struct{}{}
				regions = append(regions, region)
			}
		}
	}
	return clubs, regions
}

func GetVideoAthleteReports(c *gin.Context) {
	videoID := c.Param("id")
	userID := c.GetString("userId")
	role := c.GetString("userRole")

	var reports []model.AthleteReport
	query := config.DB.
		Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("athlete_report_items.order ASC") }).
		Where("video_id = ?", videoID).
		Order("created_at DESC")

	if role != "admin" {
		query = query.Where("user_id = ?", userID)
	}

	if err := query.Find(&reports).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar report atlet."})
		return
	}

	recentClubs, recentRegions := collectRecentSuggestions(userID)
	c.Header("Cache-Control", "private, no-store")
	c.JSON(http.StatusOK, VideoReportsListResponse{
		Reports:       enrichReports(reports),
		RecentClubs:   recentClubs,
		RecentRegions: recentRegions,
	})
}

func CreateAthleteReport(c *gin.Context) {
	videoID := c.Param("id")
	userID := c.GetString("userId")

	var req athleteReportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data report tidak valid."})
		return
	}
	if msg := validateReportRequest(&req); msg != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": msg})
		return
	}

	var video model.Video
	if err := config.DB.Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB { return db.Order("video_checklist_items.order ASC") }).First(&video, "id = ?", videoID).Error; err != nil {
		videoLookupError(c, err)
		return
	}

	var user model.User
	coachName := "Coach"
	if err := config.DB.First(&user, "id = ?", userID).Error; err == nil && strings.TrimSpace(user.Name) != "" {
		coachName = user.Name
	}

	reportID, err := newReportID()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat ID report."})
		return
	}

	inputByID := map[string]athleteReportItemInput{}
	for _, it := range req.Items {
		inputByID[it.ID] = it
	}

	items := make([]model.AthleteReportItem, 0, len(video.ChecklistItems))
	mastered := 0
	for i, def := range video.ChecklistItems {
		in := inputByID[def.ID]
		status := normalizeReportStatus(in.Status)
		if status == "understood" {
			mastered++
		}
		items = append(items, model.AthleteReportItem{
			ReportID: reportID,
			ItemID:   def.ID,
			Name:     def.Name,
			Points:   def.Points,
			Status:   status,
			Note:     in.Note,
			Order:    i,
		})
	}

	total := len(items)
	unmastered := total - mastered
	percentage := 0.0
	_, _, percentage = curriculum.ReportScore(items)

	report := model.AthleteReport{
		ID:              reportID,
		UserID:          userID,
		CoachName:       coachName,
		VideoID:         video.ID,
		CategoryID:      video.CategoryID,
		AthleteName:     req.AthleteName,
		Club:            req.Club,
		Region:          req.Region,
		TotalCount:      total,
		MasteredCount:   mastered,
		UnmasteredCount: unmastered,
		Percentage:      percentage,
		ScoringVersion:  video.ChecklistVersion,
		Items:           items,
	}

	if err := config.DB.Create(&report).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan report atlet."})
		return
	}

	enriched := enrichReports([]model.AthleteReport{report})
	c.JSON(http.StatusCreated, enriched[0])
}

func UpdateAthleteReport(c *gin.Context) {
	reportID := c.Param("id")
	userID := c.GetString("userId")
	role := c.GetString("userRole")

	var req athleteReportRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data report tidak valid."})
		return
	}
	if msg := validateReportRequest(&req); msg != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": msg})
		return
	}

	var existing model.AthleteReport
	if err := config.DB.Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("athlete_report_items.order ASC") }).First(&existing, "id = ?", reportID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Report atlet tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data report."})
		return
	}

	if existing.UserID != userID && role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Kamu tidak memiliki izin untuk mengubah report ini."})
		return
	}

	inputByID := map[string]athleteReportItemInput{}
	for _, it := range req.Items {
		inputByID[it.ID] = it
	}

	// If this report was created before checklist items existed on the video, fall back to the video's current checklist definitions.
	sourceItems := existing.Items
	if len(sourceItems) == 0 {
		var video model.Video
		if err := config.DB.Preload("ChecklistItems", func(db *gorm.DB) *gorm.DB { return db.Order("video_checklist_items.order ASC") }).First(&video, "id = ?", existing.VideoID).Error; err == nil {
			for i, def := range video.ChecklistItems {
				sourceItems = append(sourceItems, model.AthleteReportItem{
					ReportID: existing.ID,
					ItemID:   def.ID,
					Name:     def.Name,
					Points:   def.Points,
					Status:   "pending",
					Note:     "",
					Order:    i,
				})
			}
		}
	}

	updatedItems := make([]model.AthleteReportItem, 0, len(sourceItems))
	mastered := 0
	for i, oldItem := range sourceItems {
		in, exists := inputByID[oldItem.ItemID]
		status := oldItem.Status
		note := oldItem.Note
		if exists {
			status = normalizeReportStatus(in.Status)
			note = in.Note
		}
		if status == "understood" {
			mastered++
		}
		updatedItems = append(updatedItems, model.AthleteReportItem{
			ReportID: existing.ID,
			ItemID:   oldItem.ItemID,
			Name:     oldItem.Name,
			Points:   oldItem.Points,
			Status:   status,
			Note:     note,
			Order:    i,
		})
	}

	total := len(updatedItems)
	unmastered := total - mastered
	percentage := 0.0
	_, _, percentage = curriculum.ReportScore(updatedItems)

	err := config.DB.Transaction(func(tx *gorm.DB) error {
		existing.AthleteName = req.AthleteName
		existing.Club = req.Club
		existing.Region = req.Region
		existing.TotalCount = total
		existing.MasteredCount = mastered
		existing.UnmasteredCount = unmastered
		existing.Percentage = percentage
		if err := tx.Omit("Items").Save(&existing).Error; err != nil {
			return err
		}
		if err := tx.Where("report_id = ?", existing.ID).Delete(&model.AthleteReportItem{}).Error; err != nil {
			return err
		}
		if len(updatedItems) > 0 {
			if err := tx.Create(&updatedItems).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui report atlet."})
		return
	}

	existing.Items = updatedItems
	enriched := enrichReports([]model.AthleteReport{existing})
	c.JSON(http.StatusOK, enriched[0])
}

func DeleteAthleteReport(c *gin.Context) {
	reportID := c.Param("id")
	userID := c.GetString("userId")
	role := c.GetString("userRole")

	var existing model.AthleteReport
	if err := config.DB.First(&existing, "id = ?", reportID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Report atlet tidak ditemukan."})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data report."})
		return
	}

	if existing.UserID != userID && role != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Kamu tidak memiliki izin untuk menghapus report ini."})
		return
	}

	if err := config.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("report_id = ?", existing.ID).Delete(&model.AthleteReportItem{}).Error; err != nil {
			return err
		}
		return tx.Delete(&existing).Error
	}); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus report atlet."})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Report atlet berhasil dihapus."})
}

func GetAdminAthleteReports(c *gin.Context) {
	var reports []model.AthleteReport
	if err := config.DB.
		Preload("Items", func(db *gorm.DB) *gorm.DB { return db.Order("athlete_report_items.order ASC") }).
		Order("created_at DESC").
		Find(&reports).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat semua report atlet."})
		return
	}

	c.Header("Cache-Control", "private, no-store")
	c.JSON(http.StatusOK, enrichReports(reports))
}
