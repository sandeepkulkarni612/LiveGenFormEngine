CREATE PROCEDURE [dbo].[GetFormGridSettingsById]

     @TableName NVARCHAR(128) ,--= 'Users Form',

     @RecordId NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;

	
	-- Handle table name formatting
	SET @TableName = REPLACE(@TableName, ' ', '');



    BEGIN TRY

	   SELECT 

           * FROM  FormGridTableInfo   WHERE  FormName = @TableName 

            AND RecordID = @RecordId order by [GridPosition] asc;



        --SELECT 

        --    [GridPosition],[GridLabel], [InGridView],   [PipeName],

        --    [PipePattern] FROM  FormGridTableInfo   WHERE  FormName = @TableName 

        --    AND RecordID = @RecordId order by [GridPosition] asc;

    END TRY

    BEGIN CATCH

        -- Error handling code here

        SELECT 

            ERROR_MESSAGE() AS ErrorMessage;

    END CATCH

END;



--[Label] ,[IsEnable]	[IsVisible]	[InGridView]	[PlaceHolder]	[RegxPattern]	[ErrorMessage]	[ControlCSS]	[GridLabel]	[Field3]	[Field4]	

--[Field5]	[Field6]	[Field7]	[Field8]	[Field9]	[Field10]	

--RecordID	ClientId	ClientCode	FormName	FormCode	IsActive	IsDeleted	CreatedBy	CreatedDate	UpdatedBy	UpdatedDate



--DECLARE @JsonInput NVARCHAR(MAX) = '{\"columnName\":\"ingridview\",\"UpdatedData\":\"0\"}';
--EXEC [UpdateFieldData] @TableName = 'FormFieldInformation', @RecordId = 'C91B9FF3-3DAB-42C7-9FA4-E6A18B3367A7', @JsonInput='{"columnName":"ingridview","Updat
edData":"0"}';

--select * from FormFieldsInformation where TableName='Users'
--DECLARE  @TableName NVARCHAR(128)  ='FormFieldsInformation';
--DECLARE @JsonInput VARCHAR(MAX) ='{"columnName":"ingridview","UpdatedData":"0"}';
--DECLARE @RecordId VARCHAR(MA
X) ='C91B9FF3-3DAB-42C7-9FA4-E6A18B3367A7'
--DECLARE @ColumnName VARCHAR(MAX) =null;
--DECLARE @UpdatedData VARCHAR(MAX) =NULL ;
-- SELECT 
--        @ColumnName = JSON_VALUE(@JsonInput, '$.columnName'),
--        @UpdatedData = JSON_VALUE(@JsonInput, '$.
UpdatedData');
--PRINT @ColumnName
--PRINT @UpdatedData
--  DECLARE @Sql NVARCHAR(MAX);
--    SET @Sql = 'UPDATE '+ QUOTENAME(@TableName) +' SET ' + QUOTENAME(@ColumnName) + ' = ''' + @UpdatedData + ''' WHERE RecordID = ''' + @RecordId + '''' ;
--print @s
ql

--select * from FormFieldsInformation where tableName='Users'
--UPDATE [FormFieldsInformation] SET [ingridview] = '0' WHERE RecordID = 'C91B9FF3-3DAB-42C7-9FA4-E6A18B3367A7'

--boolean1 bit,boolean2 bit,boolean3 bit,boolean4 bit,boolean5 bit,boolean6 
bit,boolean7 bit,boolean8 bit,boolean9 bit,boolean10 bit,
--css1 varchar(MAX),css2 varchar(MAX),css3 varchar(MAX),css4 varchar(MAX),css5 varchar(MAX),css6 varchar(MAX),css7 varchar(MAX),css8 varchar(MAX),css9 varchar(MAX),css10 varchar(MAX),
--css11 varch
ar(MAX),css12 varchar(MAX),css13 varchar(MAX),css14 varchar(MAX),css15 varchar(MAX),css16 varchar(MAX),css17 varchar(MAX),css18 varchar(MAX),css19 varchar(MAX),css20 varchar(MAX),
--css21 varchar(MAX),css22 varchar(MAX),css23 varchar(MAX),css24 varchar(MA
X),css25 varchar(MAX)
--general1 varchar(MAX),general2 varchar(MAX),general3 varchar(MAX),general4 varchar(MAX),general5 varchar(MAX),general6 varchar(MAX),general7 varchar(MAX),general8 varchar(MAX),general9 varchar(MAX),general10 varchar(MAX),
--general
11 varchar(MAX),general12 varchar(MAX),general13 varchar(MAX),general14 varchar(MAX),general15 varchar(MAX),general16 varchar(MAX),general17 varchar(MAX),general18 varchar(MAX),general19 varchar(MAX),general20 varchar(MAX),
--general21 varchar(MAX),genera
l22 varchar(MAX),general23 varchar(MAX),general24 varchar(MAX),general25 varchar(MAX)


--SELECT [Label] ,[IsEnable],	[IsVisible],[InGridView],[PlaceHolder],[RegxPattern],[ErrorMessage],

--[ControlCSS],[GridLabel],[Field3],[Field4],[Field5],[Field6],[Field7],[Field8],[Field9],[Field10] 
--FROM FormFieldsInformation  where TableName='Users' and recordId='95ac1655-34df-4f65-a3bd-901aa85fc803'


--Select * from INFORMATION_SCHEMA.COLUMNS whe
re TABLE_NAME ='formgridtableinfo'
GO

