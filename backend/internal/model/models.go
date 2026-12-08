package model

import (
	"time"
)

type SeedState struct {
	ID string `gorm:"primaryKey;type:varchar(64)"`
}

// User represents accounts (coach/admin and athletes)
type User struct {
	ID        string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Name      string    `gorm:"type:varchar(128);not null" json:"name"`
	Email     string    `gorm:"uniqueIndex;type:varchar(128);not null" json:"email"`
	Password  string    `gorm:"type:varchar(255)" json:"-"`                  // Omitted in JSON responses
	Role      string    `gorm:"type:varchar(32);default:'user'" json:"role"` // 'user' or 'admin'
	Avatar    string    `gorm:"type:varchar(255)" json:"avatar,omitempty"`
	Bio       string    `gorm:"type:text" json:"bio,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

// Category represents the 6 artistic gymnastics MAG apparatus
type Category struct {
	ID          string    `gorm:"primaryKey;type:varchar(64)" json:"id"` // e.g., 'cat-fx'
	Name        string    `gorm:"type:varchar(128);not null" json:"name"`
	Description string    `gorm:"type:text" json:"description"`
	Thumbnail   string    `gorm:"type:text" json:"thumbnail"`
	CoverData   []byte    `gorm:"type:bytea" json:"-"`
	CoverType   string    `gorm:"type:varchar(32)" json:"-"`
	Order       int       `gorm:"not null;default:0" json:"order"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
	Videos      []Video   `gorm:"foreignKey:CategoryID" json:"videos,omitempty"`
}

// Video represents an apparatus technique demonstration video
type Video struct {
	ID                   string               `gorm:"primaryKey;type:varchar(64)" json:"id"` // e.g., 'vid-fx-1'
	CategoryID           string               `gorm:"type:varchar(64);index;not null" json:"categoryId"`
	Title                string               `gorm:"type:varchar(255);not null" json:"title"`
	Description          string               `gorm:"type:text" json:"description"`
	Execution            string               `gorm:"type:text" json:"execution"`
	DriveFileID          string               `gorm:"type:varchar(128)" json:"driveFileId"`
	DriveLink            string               `gorm:"type:text" json:"driveLink"`
	Thumbnail            string               `gorm:"type:text" json:"thumbnail"`
	Duration             string               `gorm:"type:varchar(32)" json:"duration"`
	Level                string               `gorm:"type:varchar(64)" json:"level"` // 'Foundation', 'Intermediate', 'Advanced' (or Level 1/2/3)
	EpisodeNum           int                  `gorm:"default:1" json:"episodeNum"`
	IsFree               bool                 `gorm:"default:false" json:"isFree"`
	CreatedAt            time.Time            `json:"createdAt"`
	UpdatedAt            time.Time            `json:"updatedAt"`
	ChecklistItems       []VideoChecklistItem `gorm:"foreignKey:VideoID;constraint:OnDelete:CASCADE" json:"checklistItems"`
	ChecklistInitialized bool                 `gorm:"not null;default:false" json:"-"`
	ChecklistVersion     string               `gorm:"type:varchar(64)" json:"checklistVersion"`
}

// Technique represents a curriculum skill/movement item for an apparatus level
type Technique struct {
	ID          string    `gorm:"primaryKey;type:varchar(64)" json:"id"` // e.g., 'tech-fx-1-1'
	CategoryID  string    `gorm:"type:varchar(64);index;not null" json:"categoryId"`
	Level       int       `gorm:"not null;default:1" json:"level"` // 1, 2, or 3
	Name        string    `gorm:"type:varchar(255);not null" json:"name"`
	Description string    `gorm:"type:text" json:"description,omitempty"`
	Order       int       `gorm:"not null;default:0" json:"order"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

// AthleteProgress records an athlete's completion of a specific technique
type AthleteProgress struct {
	ID          string     `gorm:"primaryKey;type:varchar(64)" json:"id"`
	AthleteID   string     `gorm:"type:varchar(64);index;not null" json:"athleteId"`
	TechniqueID string     `gorm:"type:varchar(64);index;not null" json:"techniqueId"`
	IsCompleted bool       `gorm:"default:false" json:"isCompleted"`
	CompletedAt *time.Time `json:"completedAt,omitempty"`
	CreatedAt   time.Time  `json:"createdAt"`
	UpdatedAt   time.Time  `json:"updatedAt"`
}

// TechniqueEvaluation stores coaching notes and status per technique for an athlete
type TechniqueEvaluation struct {
	ID          string    `gorm:"primaryKey;type:varchar(64)" json:"id"`
	AthleteID   string    `gorm:"type:varchar(64);index;not null" json:"athleteId"`
	TechniqueID string    `gorm:"type:varchar(64);index;not null" json:"techniqueId"`
	CoachID     string    `gorm:"type:varchar(64);not null" json:"coachId"`
	CoachName   string    `gorm:"type:varchar(128)" json:"coachName,omitempty"`
	Notes       string    `gorm:"type:text" json:"notes"`
	Score       string    `gorm:"type:varchar(32)" json:"score,omitempty"` // e.g., 'Mastered', 'Needs Work', 'Developing'
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

type VideoChecklistItem struct {
	VideoID string   `gorm:"primaryKey;type:varchar(64)" json:"-"`
	ID      string   `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Name    string   `gorm:"type:varchar(500);not null" json:"name"`
	Points  *float64 `gorm:"type:numeric(8,2)" json:"points"`
	Order   int      `gorm:"not null;default:0" json:"-"`
}

type PersonalVideoProgress struct {
	UserID    string    `gorm:"primaryKey;type:varchar(64)" json:"-"`
	VideoID   string    `gorm:"primaryKey;type:varchar(64)" json:"-"`
	ItemID    string    `gorm:"primaryKey;type:varchar(64)" json:"-"`
	Status    string    `gorm:"type:varchar(16);not null;default:'pending';check:status IN ('pending','review','understood')" json:"status"`
	Note      string    `gorm:"type:text" json:"note"`
	CreatedAt time.Time `json:"-"`
	UpdatedAt time.Time `json:"-"`
}

type PersonalVideoNote struct {
	UserID    string    `gorm:"primaryKey;type:varchar(64)" json:"-"`
	VideoID   string    `gorm:"primaryKey;type:varchar(64)" json:"-"`
	Note      string    `gorm:"type:text" json:"note"`
	CreatedAt time.Time `json:"-"`
	UpdatedAt time.Time `json:"-"`
}

// AthleteReport stores a submitted skill mastery assessment for an athlete on a video/level
type AthleteReport struct {
	ID              string              `gorm:"primaryKey;type:varchar(64)" json:"id"`
	UserID          string              `gorm:"type:varchar(64);index;not null" json:"userId"`
	CoachName       string              `gorm:"type:varchar(128);not null" json:"coachName"`
	VideoID         string              `gorm:"type:varchar(64);index;not null" json:"videoId"`
	CategoryID      string              `gorm:"type:varchar(64);index;not null" json:"categoryId"`
	AthleteName     string              `gorm:"type:varchar(128);index;not null" json:"athleteName"`
	Club            string              `gorm:"type:varchar(128);index;not null" json:"club"`
	Region          string              `gorm:"type:varchar(128);index;not null" json:"region"`
	TotalCount      int                 `gorm:"not null;default:0" json:"totalCount"`
	MasteredCount   int                 `gorm:"not null;default:0" json:"masteredCount"`
	UnmasteredCount int                 `gorm:"not null;default:0" json:"unmasteredCount"`
	Percentage      float64             `gorm:"not null;default:0" json:"percentage"`
	ScoringVersion  string              `gorm:"type:varchar(64)" json:"scoringVersion"`
	PreviousScoring string              `gorm:"type:text" json:"-"`
	Items           []AthleteReportItem `gorm:"foreignKey:ReportID;constraint:OnDelete:CASCADE" json:"items"`
	CreatedAt       time.Time           `json:"createdAt"`
	UpdatedAt       time.Time           `json:"updatedAt"`
}

// AthleteReportItem stores each checklist item status and note inside an AthleteReport
type AthleteReportItem struct {
	ReportID string   `gorm:"primaryKey;type:varchar(64)" json:"-"`
	ItemID   string   `gorm:"primaryKey;type:varchar(64)" json:"id"`
	Name     string   `gorm:"type:varchar(500);not null" json:"name"`
	Points   *float64 `gorm:"type:numeric(8,2)" json:"points"`
	Status   string   `gorm:"type:varchar(16);not null;default:'pending';check:status IN ('pending','understood')" json:"status"`
	Note     string   `gorm:"type:text" json:"note"`
	Order    int      `gorm:"not null;default:0" json:"-"`
}
