namespace LiveGenFormEngineServer.Models
{
    public class TableColumnInfo
    {
        //public int ORDINAL_POSITION { get; set; }
        public int OrdinalPosition { get; set; }
        //,COLUMN_NAME, DATA_TYPE,CHARACTER_MAXIMUM_LENGTH,IS_NULLABLE
        public string? ColumnName { get; set; }
        public string? DataType { get; set; }
        public bool? IsEnabled { get; set; }
        public bool? IsVisible { get; set; }
      //  public bool? InGridView { get; set; }
     //   public string? GridLabel { get; set; }
        public string? Label { get; set; }
        public string? PlaceHolder { get; set; }
        public string? ControlType { get; set; }
        public string? RegxPattern { get; set; }
        public string? AttachedTable { get; set; }
        public string? AttachedColumn  { get; set; }
        public string? ControlCSS { get; set; }
        public bool? IsRequired { get; set; }
      //  public int? GridPosition { get; set; }
        public string? LoadDataInDropdown { get; set; }
        public int? PositionInForm { get; set; }
        public string? DataFormat { get; set; }
        public bool? FieldLock { get; set; }
        public string? Field9 { get; set; }
        public string? Field10 { get; set; }
        public string? ClientFormName { get; set; }
        public string? ClientCode { get; set; }
        public string? ErrorMessage { get; set; }
        public string? AttachedColumnNamesForValues { get; set; }
        //public string ClientFormName { get; set; }
        public string PatternType { get; set; }

        public Guid? RecordId { get; set; }
        //public int Column_Length { get; set; }       
        //public bool IsNullable { get; set; }
        //public bool IsForeignKey { get; set; }
        //public string ForeignKeyConstraintName { get; set; }
        //public string ReferencedTable { get; set; }
        //public string ReferencedColumn { get; set; }

        public string? DataText { get; set; }
        public string? DataValue { get; set; }

    }

}
